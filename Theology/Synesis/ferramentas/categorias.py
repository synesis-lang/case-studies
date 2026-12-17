"""Escreve `categoria` e `icone` nos blocos da ontologia (camada de apresentação do mapa).

Uso (na pasta do projeto):
    python ferramentas/categorias.py            # aplica; lista lemas sem categoria

A categoria não é conceito analítico: não entra nas relações nem nas definições.
Serve só para agrupar e desenhar os nós no painel. Proposta na revisão assistida
(Claude, 2026-12-13); a confirmar pelo pesquisador. Rodar de novo substitui os valores.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

PROJETO = Path(__file__).resolve().parent.parent
ONTOLOGIA = PROJETO / "synesis_nt.syno"

CATEGORIAS = {
    "familia": "synesis syniemi synetos asynetos",
    "divino": "theos pater kyrios iesous christos",
    "pessoas": "adelphos aner anthypatos ethnos exo ioannes laos loipos mathetes nepios ochlos paulos "
               "pharisaios saddoukaios sergios_paulos sophos",
    "interior": "kardia nous psyche ischys",
    "sentidos": "akouo blepo horao",
    "palavra": "logos rhema graphe parabole didache mysterion apokrisis thelema",
    "mente": "noeo ginosko epignosis plerophoria dialogizomai ekzeteo metreo synkrino anaginosko",
    "bloqueio": "poroo pachyno kammyo skotizo krypto mataioo",
    "consequencia": "epistrepho iaomai aphiemi karpophoreo soteria existemi harpazo",
    "conduta": "agapao doxazo eucharisteo tolmao synistemi parorgizo",
    "qualidade": "sophia agape pneumatikos ploutos asynthetos astorgos aspondos aneleemon aphron",
    "coisas": "artos zyme cheir",
}
# Desenho próprio quando o da categoria não serve.
ICONES = {"akouo": "ouvido", "kammyo": "olho-fechado", "artos": "pao", "cheir": "mao", "harpazo": "ave"}

CAT_DE = {lema: cat for cat, lemas in CATEGORIAS.items() for lema in lemas.split()}


def main() -> int:
    blocos = re.split(r"(?=^ONTOLOGY )", ONTOLOGIA.read_text(encoding="utf-8"), flags=re.M)
    sem = []
    saida = []
    for b in blocos:
        m = re.match(r"ONTOLOGY (\S+)", b)
        if not m:
            saida.append(b)
            continue
        nome = m.group(1)
        b = re.sub(r"^\s+(categoria|icone):.*\n", "", b, flags=re.M)
        extra = ""
        if nome in CAT_DE:
            extra += f"    categoria: {CAT_DE[nome]}\n"
        else:
            sem.append(nome)
        if nome in ICONES:
            extra += f"    icone: {ICONES[nome]}\n"
        saida.append(b.replace("END ONTOLOGY", extra + "END ONTOLOGY", 1))
    ONTOLOGIA.write_text("".join(saida), encoding="utf-8", newline="\n")
    sobra = sorted(set(CAT_DE) - {re.match(r"ONTOLOGY (\S+)", b).group(1) for b in blocos if b.startswith("ONTOLOGY ")})
    print(f"sem categoria: {', '.join(sem) or 'nenhum'}; mapeados sem bloco: {', '.join(sobra) or 'nenhum'}")
    return 1 if sem else 0


if __name__ == "__main__":
    sys.exit(main())
