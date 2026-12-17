"""Leitura e validação do plano de etapas; texto das regras recuperado do template.

O plano é fixo (plano_sa29.json). O que se valida aqui é o que o Python consegue
garantir: cobertura de todos os campos SOURCE/ITEM, referências a campos
existentes, dependências para etapas anteriores e sem ciclo. Validar a
estrutura NÃO prova que as dependências semânticas estão completas (§4.4).
"""

from __future__ import annotations

import json
from pathlib import Path

PLANO_PADRAO = Path(__file__).resolve().parents[1] / "plano_sa29.json"


def carregar(caminho: Path = PLANO_PADRAO) -> dict:
    return json.loads(caminho.read_text(encoding="utf-8"))


def validar(plano: dict, ctx: dict) -> list[str]:
    """Problemas estruturais do plano (lista vazia = válido)."""
    erros: list[str] = []
    campos_tpl = {**{f"SOURCE.{n}": s for n, s in ctx["source_fields"].items()},
                  **{f"ITEM.{n}": s for n, s in ctx["item_fields"].items()}}
    todos = {n.split(".", 1)[1] for n in campos_tpl}
    cobertos: dict[str, str] = {}
    vistas: list[str] = []
    for et in plano["etapas"]:
        for c in et["campos"]:
            chave = f"{et['escopo']}.{c}"
            if chave not in campos_tpl:
                erros.append(f"{et['id']}: campo {chave} não existe no template")
            elif chave in cobertos:
                erros.append(f"{et['id']}: campo {chave} já coberto por {cobertos[chave]}")
            else:
                cobertos[chave] = et["id"]
        for c, parte in et["regras"]:
            if c not in todos:
                erros.append(f"{et['id']}: regra de campo inexistente {c}")
            if parte not in ("completo", "relacoes"):
                erros.append(f"{et['id']}: parte de regra desconhecida {parte}")
        for d in et["depende_de"]:
            if d not in vistas:
                erros.append(f"{et['id']}: depende de {d}, que não vem antes (ciclo ou ordem)")
        vistas.append(et["id"])
    for chave in campos_tpl:
        if chave not in cobertos:
            erros.append(f"campo {chave} sem etapa no plano")
    return erros


def texto_regras(ctx: dict, regras: list[list[str]]) -> str:
    """Bloco de regras de uma etapa, com o texto original do template (função do coder)."""
    from synesis_coder.prompt_builder import _field_instruction, _generic_source_instruction

    specs = {**ctx["source_fields"], **ctx["item_fields"]}
    linhas: list[str] = []
    for nome, parte in regras:
        spec = specs[nome]
        if parte == "relacoes":
            rel = spec.relations or {}
            corpo = (spec.description or "").strip()
            corpo += "\n    Available relations:\n" + "\n".join(f"      {k}: {v}" for k, v in rel.items())
        else:
            fallback = _generic_source_instruction(nome) if nome in ctx["source_fields"] else None
            corpo = _field_instruction(nome, spec, ctx["chain_relations"], fallback=fallback, json_path=True)
        linhas.append(f"\n  {nome} ({spec.type.name}):\n    {corpo}")
    return "FIELD RULES (verbatim from the project template):" + "\n".join(linhas)


def roteiro(plano: dict) -> str:
    """Roteiro explícito da configuração A1, derivado das MESMAS etapas do plano."""
    passos = {
        "source": "fill the SOURCE fields ({c}) from the abstract only",
        "selecao": "apply the SELECTION TEST of `{c}` to every sentence, one by one; keep only the "
                   "sentences that pass, copied exactly",
        "zona": "classify `{c}` of each selected excerpt",
        "termos": "for each selected excerpt, list the concepts the excerpt itself names, following "
                  "FACTOR NAMING and GRANULARITY of the chain field; drop the excerpt if it names fewer than two",
        "relacoes": "for each excerpt, decide each relation (`{c}`): type by the selection tests, direction by "
                    "the direction guidelines, sequential vs parallel, moderators and shared qualifiers; one "
                    "bundle per relation; drop the excerpt if no relation is stated",
        "classificacao": "for each bundle, decide {c} from the proposition and the relation already chosen",
        "textos": "only then write {c} for each bundle/ITEM, explaining the decisions already made",
    }
    linhas = ["WORK PLAN — internally follow these steps in this order before writing the JSON "
              "(do not output the steps):"]
    for i, et in enumerate(plano["etapas"], 1):
        campos = ", ".join(et["campos"]) or et.get("subdecisao", "")
        linhas.append(f"{i}. {passos[et['objetivo']].format(c=campos)}.")
    return "\n".join(linhas)
