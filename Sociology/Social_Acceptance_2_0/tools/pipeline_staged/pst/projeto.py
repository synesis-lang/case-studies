"""Contexto do projeto, abstracts, segmentação, leitura de .syn e sorteio da amostra.

Tudo aqui é leitura: o contexto vem do `load_project` do coder e os abstracts do
mesmo `parse_bib_entries` do modo abstract, para que o teste veja o texto que a
campanha viu.
"""

from __future__ import annotations

import contextlib
import hashlib
import io
import random
import re
from dataclasses import dataclass, field
from pathlib import Path

PROJETO_DIR = Path(__file__).resolve().parents[3]
SYNP = PROJETO_DIR / "social_acceptance_2_0.synp"
BIB = PROJETO_DIR / "sources" / "social_acceptance.bib"
ANOTACOES = PROJETO_DIR / "annotations"
TEMPLATE = PROJETO_DIR / "social_acceptance_2_0.synt"


def carregar_ctx() -> dict:
    """`load_project` sem anotações: nenhuma configuração recebe a lista de conceitos.

    A campanha A recebeu `EXISTING PROJECT CONCEPTS` crescente entre lotes. Aqui
    a lista é desligada em todas as configurações novas porque (1) as anotações
    atuais já contêm os conceitos das próprias referências sorteadas, e (2) a
    decisão de 2026-10-12 (etapa axial) põe a lista em dúvida. A diferença em
    relação a A fica registrada no relatório.
    """
    from synesis_coder.project_loader import load_project

    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        ctx = load_project(SYNP, load_annotations=False)
    # as anotações da campanha estão em inglês; o .env do coder define pt-BR, que não é lido aqui
    ctx["output_language"] = None
    return ctx


def assinatura_template() -> str:
    return hashlib.sha256(TEMPLATE.read_bytes()).hexdigest()[:16]


def abstracts() -> dict[str, str]:
    from synesis_coder.modes.abstract_mode import parse_bib_entries

    with contextlib.redirect_stdout(io.StringIO()):
        return {e["bibref"]: e["abstract"] for e in parse_bib_entries(BIB)}


# ---------------------------------------------------------------------------
# Segmentação em frases, com intervalos do texto original
# ---------------------------------------------------------------------------

_FIM = re.compile(r"[.!?][\"'”’)\]]*\s+")
_ABREV = re.compile(r"(?:\b(?:e\.g|i\.e|et al|vs|cf|approx|Fig|Figs|Eq|No|Dr|Mr|Ms|Prof|St|U\.S|U\.K|ca)|\b[A-Z])\.$")


@dataclass
class Segmento:
    id: int
    ini: int
    fim: int
    texto: str


def segmentar(texto: str) -> list[Segmento]:
    """Frases com início e fim no texto ORIGINAL (a citação é recortada daí, nunca reescrita)."""
    cortes = [0]
    for m in _FIM.finditer(texto):
        antes = texto[max(0, m.start() - 12):m.start() + 1]
        depois = texto[m.end():m.end() + 1]
        if _ABREV.search(antes):
            continue
        if depois and not (depois.isupper() or depois.isdigit() or depois in "\"“'(["):
            continue
        cortes.append(m.end())
    cortes.append(len(texto))
    segs: list[Segmento] = []
    for a, b in zip(cortes, cortes[1:]):
        trecho = texto[a:b]
        ini = a + (len(trecho) - len(trecho.lstrip()))
        fim = a + len(trecho.rstrip())
        if fim > ini:
            segs.append(Segmento(len(segs) + 1, ini, fim, texto[ini:fim]))
    return segs


def texto_marcado(segs: list[Segmento]) -> str:
    return "\n".join(f"[S{s.id}] {s.texto}" for s in segs)


def normalizar(s: str) -> str:
    s = s.replace("“", '"').replace("”", '"').replace("’", "'").replace("‘", "'").replace("–", "-").replace("—", "-")
    return re.sub(r"\s+", " ", s).strip()


# ---------------------------------------------------------------------------
# Leitura de .syn (A e saídas) numa estrutura comum
# ---------------------------------------------------------------------------

@dataclass
class Bundle:
    chain: str
    status: str = ""
    sign: str = ""
    condition: str = ""
    note: str = ""

    @property
    def hops(self) -> list[tuple[str, str, str]]:
        p = [x.strip() for x in self.chain.split("->")]
        return [(p[i], p[i + 1], p[i + 2]) for i in range(0, len(p) - 2, 2)]


@dataclass
class Item:
    text: str = ""
    zone: str = ""
    observation: str = ""
    bundles: list[Bundle] = field(default_factory=list)


@dataclass
class Anotacao:
    source: dict[str, str] = field(default_factory=dict)
    items: list[Item] = field(default_factory=list)


_CAB = re.compile(r"^(SOURCE|ITEM)\s+@(\S+)")
_CAMPO = re.compile(r"^\s*([A-Za-z_]\w*)\s*:\s?(.*)$")
_CAMPOS_BUNDLE = ("status", "sign", "condition", "note")


def ler_syn(texto: str) -> dict[str, Anotacao]:
    """SOURCE e ITEMs por bibref. Cada `chain:` abre um bundle; os campos seguintes o completam."""
    out: dict[str, Anotacao] = {}
    bloco, ref, atual = None, None, None
    for linha in texto.splitlines():
        s = linha.strip()
        if m := _CAB.match(s):
            bloco, ref = m.group(1), m.group(2)
            out.setdefault(ref, Anotacao())
            atual = Item() if bloco == "ITEM" else None
            continue
        if s in ("END SOURCE", "END ITEM"):
            if bloco == "ITEM" and atual is not None:
                out[ref].items.append(atual)
            bloco, atual = None, None
            continue
        if bloco is None or not (m := _CAMPO.match(linha)):
            continue
        nome, valor = m.group(1), m.group(2).strip()
        if bloco == "SOURCE":
            out[ref].source[nome] = valor
        elif nome == "chain":
            atual.bundles.append(Bundle(valor))
        elif nome in _CAMPOS_BUNDLE and atual.bundles:
            setattr(atual.bundles[-1], nome, valor)
        elif nome in ("text", "zone", "observation"):
            setattr(atual, nome, valor)
    return out


def anotacoes_campanha() -> dict[str, Anotacao]:
    """Linha de base A: a campanha Sonnet 5.5 / v2.9 já gravada em annotations/."""
    out: dict[str, Anotacao] = {}
    for p in sorted(ANOTACOES.glob("*.syn")):
        out.update(ler_syn(p.read_text(encoding="utf-8")))
    return out


# ---------------------------------------------------------------------------
# Amostra
# ---------------------------------------------------------------------------

_ASPAS = re.compile(r"[\"“]([^\"”]{25,})[\"”]")


def trechos_exemplo_template() -> list[str]:
    """Citações entre aspas nas GUIDELINES: um abstract que as contenha foi fonte de exemplo."""
    return [normalizar(m.group(1)).lower() for m in _ASPAS.finditer(TEMPLATE.read_text(encoding="utf-8"))]


def sortear(n: int, semente: int, resumos: dict[str, str], campanha: dict[str, Anotacao]) -> dict:
    exemplos = trechos_exemplo_template()
    excluidas, candidatas = {}, []
    for ref in sorted(resumos):
        ab = normalizar(resumos[ref]).lower()
        if ref not in campanha or not campanha[ref].source:
            excluidas[ref] = "sem SOURCE na campanha A"
        elif any(e in ab for e in exemplos):
            excluidas[ref] = "abstract contém exemplo citado no template"
        else:
            candidatas.append(ref)
    escolhidas = sorted(random.Random(semente).sample(candidatas, n))
    return {"semente": semente, "n": n, "candidatas": len(candidatas), "refs": escolhidas,
            "excluidas": excluidas}
