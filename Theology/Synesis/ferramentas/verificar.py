"""Verifica as regras do synesis_nt que o compilador não cobre.

Uso:
    synesis compile synesis_nt.synp --json synesis_nt.json
    python ferramentas/verificar.py synesis_nt.json

Regras:
    1. Toda ocorrência dos recortes tem ao menos um ITEM.
    2. Todo ITEM corresponde a uma ocorrência (verso + forma_gr) e copia o lema certo.
    3. Todo ITEM tem uma só cadeia, e o lema da ocorrência é um de seus nós.
    4. trecho_pt e trecho_gr são cópia literal do recorte, e o grego contém a forma.
    5. Todo nó definido na ontologia tem número de Strong presente no recorte,
       ou a evidência começa com [implícito]. Os Strong do recorte vêm do TR
       (servidor de textos ou cache), pela faixa em [recorte].versos.
"""

from __future__ import annotations

import functools
import json
import sys
import tomllib
from collections import defaultdict
from pathlib import Path

import recortes
import trechos

PROJETO = Path(__file__).resolve().parent.parent
PRONOMES = {
    "autos", "ego", "emou", "sy", "hymeis", "hemeis", "houtos", "ekeinos",
    "hos", "tis", "heautou", "allelon", "autois", "autou", "auton",
}


def main(caminho_json: str) -> int:
    dados = json.loads(Path(caminho_json).read_text(encoding="utf-8"))

    recortes = {}
    for arquivo in sorted((PROJETO / "recortes").glob("*.toml")):
        with arquivo.open("rb") as f:
            r = tomllib.load(f)
        recortes[r["recorte"]["id"]] = r

    strong_do_no = {nome: o.get("strong") for nome, o in (dados.get("ontology") or {}).items()}

    problemas: list[str] = []
    cobertas: set[tuple] = set()
    for item in dados.get("corpus", []):
        rid = item["source_ref"].lstrip("@")
        d = item["data"]
        onde = f"{rid} ({item['traceability']['file'].split('anotacoes')[-1].lstrip(chr(92) + '/')}:{item['traceability']['line']})"
        r = recortes.get(rid)
        if r is None:
            problemas.append(f"{onde}: recorte inexistente")
            continue

        ocorr = {(o["verso"], o["forma_gr"]): o for o in r["ocorrencias"]}
        chave = (d.get("verso"), d.get("forma_gr"))
        o = ocorr.get(chave)
        if o is None:
            problemas.append(f"{onde}: {chave} não é uma ocorrência do recorte")
        else:
            cobertas.add((rid, *chave))
            if d.get("lema") != o["lema"]:
                problemas.append(f"{onde}: lema {d.get('lema')} difere de {o['lema']}")

        for campo, lingua, exigido in (("trecho_pt", "pt", None), ("trecho_gr", "gr", d.get("forma_gr"))):
            valor = d.get(campo)
            valor = valor[0] if isinstance(valor, list) else valor
            erro = trechos.conferir(valor or "", r["texto"][lingua], exigido)
            if erro:
                problemas.append(f"{onde}: {campo} {erro}")

        cadeias = d.get("chain") or []
        # O JSON traz saltos; saltos contíguos (to == from seguinte) são uma só cadeia.
        n_cadeias = sum(
            1 for i, c in enumerate(cadeias) if i == 0 or cadeias[i - 1]["to"] != c["from"]
        )
        if n_cadeias != 1:
            problemas.append(f"{onde}: {n_cadeias} cadeias; o ITEM deve ter uma")
        if any(c["from"] == c["to"] for c in cadeias):
            problemas.append(f"{onde}: cadeia liga {cadeias[0]['from']} a si mesmo")
        nos = {c["from"] for c in cadeias} | {c["to"] for c in cadeias}
        for no in sorted(nos & PRONOMES):
            problemas.append(f"{onde}: pronome {no} como nó; use o referente marcado [implícito]")
        if d.get("lema") not in nos:
            problemas.append(f"{onde}: a cadeia não passa por {d.get('lema')}")

        evid = d.get("evidencia") or ""
        evid = evid[0] if isinstance(evid, list) else evid
        no_recorte = _strongs(rid, r)
        for no in sorted(nos if no_recorte else ()):
            s = strong_do_no.get(no)
            if s and s not in no_recorte and not evid.startswith("[implícito]"):
                problemas.append(f"{onde}: {no} ({s}) não está no recorte e não foi marcado [implícito]")

    for rid, r in recortes.items():
        for o in r["ocorrencias"]:
            if (rid, o["verso"], o["forma_gr"]) not in cobertas:
                problemas.append(f"{rid}: ocorrência {o['verso']} {o['forma_gr']} sem ITEM")

    sem_ontologia = sorted({
        n for item in dados.get("corpus", []) for c in item["data"].get("chain") or []
        for n in (c["from"], c["to"]) if n not in strong_do_no
    })
    total = sum(len(r["ocorrencias"]) for r in recortes.values())
    print(f"{len(dados.get('corpus', []))} ITEMs; {len(cobertas)} de {total} ocorrências cobertas.")
    if sem_ontologia:
        print(f"{len(sem_ontologia)} nó(s) sem ONTOLOGY (regra 4 não verificada): {', '.join(sem_ontologia)}")
    for p in problemas:
        print("  -", p)
    return 1 if problemas else 0


_SEM_STRONG: list[str] = []


@functools.cache
def _faixa_strongs(versos: str) -> frozenset:
    return frozenset(recortes.strongs(versos))


def _strongs(rid: str, r: dict) -> frozenset:
    """Strong das palavras do recorte, lidos do TR; vazio se a faixa não resolve."""
    try:
        return _faixa_strongs(r["recorte"]["versos"])
    except Exception as exc:  # noqa: BLE001 — servidor fora do ar ou faixa inválida
        if rid not in _SEM_STRONG:
            _SEM_STRONG.append(rid)
            print(f"aviso: {rid}: regra 4 não verificada ({exc})")
        return frozenset()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1]))
