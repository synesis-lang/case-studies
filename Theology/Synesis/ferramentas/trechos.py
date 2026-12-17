"""Preenche trecho_pt e trecho_gr nos ITEMs que ainda não os têm.

Uso:
    python ferramentas/trechos.py                    # todos os .syn de anotacoes/
    python ferramentas/trechos.py anotacoes/mt16_12.syn

Não refaz a anotação: para cada ITEM sem trecho, envia ao modelo o recorte, a
evidência e a cadeia já existentes e pede só os dois trechos. Cada trecho é
conferido antes de ser gravado: precisa ser cópia literal do recorte (partes
separadas por [...]) e o grego precisa conter a forma da ocorrência. O que não
passa na conferência, depois de uma nova tentativa, fica sem trecho e é listado.

Conexão (as mesmas variáveis do synesis-coder):
    SYNESIS_CODER_API_URL   (padrão https://openrouter.ai/api)
    SYNESIS_CODER_API_KEY
    SYNESIS_CODER_MODEL     (padrão deepseek/deepseek-v4-pro)
"""

from __future__ import annotations

import json
import os
import re
import sys
import tomllib
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

PROJETO = Path(__file__).resolve().parent.parent
URL = os.environ.get("SYNESIS_CODER_API_URL", "https://openrouter.ai/api").rstrip("/") + "/v1/chat/completions"
MODELO = os.environ.get("SYNESIS_CODER_MODEL", "deepseek/deepseek-v4-pro")
SEP = "[...]"

INSTRUCAO = """Você recebe um recorte bíblico em português (Almeida Original) e em grego
(Textus Receptus, sem acentos) e UMA relação já anotada nele. Devolva os dois
trechos que fundamentam essa relação.

trecho_pt: copie de texto_pt, letra por letra, o menor trecho que contém a
tradução da ocorrência e a palavra ligada pela cadeia. Mantenha grafia e
pontuação. Não inclua números de versículo entre parênteses. Se as palavras
estão distantes, copie os dois segmentos separados por [...]. Se o outro nó é
[implícito], copie o segmento com a ocorrência e a palavra que o exige.

trecho_gr: copie de texto_gr, letra por letra, o trecho correspondente. Ele
precisa conter a forma grega da ocorrência. Não acrescente acentos. Use [...]
nos mesmos pontos de trecho_pt.

Responda só com JSON: {"trecho_pt": "...", "trecho_gr": "..."}"""


def _norm(t: str) -> str:
    return " ".join(t.split())


def conferir(trecho: str, texto: str, exigido: str | None = None) -> str | None:
    """Devolve o problema encontrado, ou None se o trecho é cópia literal."""
    if not trecho or trecho.startswith('"') or "->" in trecho:
        return "trecho vazio, entre aspas ou com ->"
    if re.search(r"\(\d+\)", trecho):
        return "trecho com número de versículo"
    base = _norm(texto)
    for parte in trecho.split(SEP):
        parte = _norm(parte.strip(" .;,"))
        if parte and parte not in base:
            return f"não é cópia literal: {parte[:60]!r}"
    if exigido and exigido not in trecho:
        return f"não contém a forma {exigido}"
    return None


def _pedir(mensagens: list) -> dict:
    corpo = {
        "model": MODELO,
        "messages": mensagens,
        "temperature": 0,
        "reasoning": {"effort": "none"},
        "response_format": {
            "type": "json_schema",
            "json_schema": {
                "name": "trechos", "strict": True,
                "schema": {
                    "type": "object",
                    "properties": {"trecho_pt": {"type": "string"}, "trecho_gr": {"type": "string"}},
                    "required": ["trecho_pt", "trecho_gr"], "additionalProperties": False,
                },
            },
        },
    }
    req = urllib.request.Request(
        URL, data=json.dumps(corpo).encode("utf-8"),
        headers={"Authorization": f"Bearer {os.environ['SYNESIS_CODER_API_KEY']}",
                 "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=120) as r:
        resposta = json.load(r)
    return json.loads(resposta["choices"][0]["message"]["content"])


def _campo(bloco: str, nome: str) -> str:
    m = re.search(rf"(?m)^\s*{nome}:\s*(.*)$", bloco)
    return m.group(1).strip() if m else ""


def trechos_do_item(bloco: str, texto: dict) -> tuple[dict | None, str]:
    dados = {
        "texto_pt": texto["pt"], "texto_gr": texto["gr"],
        "verso": _campo(bloco, "verso"), "forma_gr": _campo(bloco, "forma_gr"),
        "termo_pt": _campo(bloco, "termo_pt"),
        "evidencia": _campo(bloco, "evidencia"), "chain": _campo(bloco, "chain"),
    }
    mensagens = [
        {"role": "system", "content": INSTRUCAO},
        {"role": "user", "content": json.dumps(dados, ensure_ascii=False, indent=1)},
    ]
    problema = "sem resposta"
    for _ in range(2):
        try:
            r = _pedir(mensagens)
        except Exception as exc:  # noqa: BLE001 — rede ou JSON inválido: tenta de novo
            problema = f"falha na chamada: {exc}"
            continue
        problema = (conferir(r["trecho_pt"], texto["pt"])
                    or conferir(r["trecho_gr"], texto["gr"], dados["forma_gr"]))
        if problema is None:
            return r, ""
        mensagens += [
            {"role": "assistant", "content": json.dumps(r, ensure_ascii=False)},
            {"role": "user", "content": f"Recusado: {problema}. Copie literalmente do texto e responda de novo."},
        ]
    return None, problema


def processar(arquivo: Path) -> list[str]:
    rid = arquivo.stem
    with (PROJETO / "recortes" / f"{rid}.toml").open("rb") as f:
        texto = tomllib.load(f)["texto"]
    conteudo = arquivo.read_text(encoding="utf-8")
    blocos = re.split(r"(?m)(?=^ITEM @)", conteudo)
    pendentes = [i for i, b in enumerate(blocos)
                 if b.startswith("ITEM @") and not re.search(r"(?m)^\s*trecho_pt:", b)]
    with ThreadPoolExecutor(max_workers=4) as pool:
        resultados = list(pool.map(lambda i: trechos_do_item(blocos[i], texto), pendentes))
    falhas = []
    for i, (r, problema) in zip(pendentes, resultados):
        if r is None:
            falhas.append(f"{rid}: ITEM {_campo(blocos[i], 'chain')} — {problema}")
            continue
        blocos[i] = re.sub(
            r"(?m)^(\s*)(polaridade:.*)$",
            lambda m: f"{m.group(1)}{m.group(2)}\n{m.group(1)}trecho_pt: {_norm(r['trecho_pt'])}"
                      f"\n{m.group(1)}trecho_gr: {_norm(r['trecho_gr'])}",
            blocos[i], count=1,
        )
    arquivo.write_text("".join(blocos), encoding="utf-8", newline="\n")
    print(f"{rid}: {len(pendentes) - len(falhas)} de {len(pendentes)} ITEM(s) preenchidos")
    return falhas


if __name__ == "__main__":
    arquivos = [Path(a) for a in sys.argv[1:]] or sorted((PROJETO / "anotacoes").glob("*.syn"))
    falhas = [f for a in arquivos for f in processar(a)]
    if falhas:
        print(f"\n{len(falhas)} ITEM(s) sem trecho:")
        for f in falhas:
            print("  -", f)
    sys.exit(1 if falhas else 0)
