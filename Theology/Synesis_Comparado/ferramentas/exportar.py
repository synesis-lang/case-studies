"""Gera os dados do dashboard comparado: web/dados_nt.json e web/dados_ar.json.

Uso (na pasta Synesis_Comparado/):
    python ferramentas/exportar.py

Lê os JSON compilados dos dois projetos, que continuam independentes:
    ../Synesis/synesis_nt.json              (synesis compile synesis_nt.synp --json synesis_nt.json)
    ../Synesis_Aristoteles/synesis_ar.json  (synesis compile synesis_ar.synp --json synesis_ar.json)

Os dois arquivos de saída têm o mesmo formato. O que muda de um corpus para o
outro (língua de leitura, sistema de referência, fontes, rótulos) vai no bloco
"corpus"; o painel não traz nenhum texto próprio de um dos dois.

Aborta se o template ganhou uma relação sem rótulo ou se uma cadeia usa um lema
sem bloco ONTOLOGY.
"""

from __future__ import annotations

import json
import re
import sys
import tomllib
from collections import Counter
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
TEOLOGIA = RAIZ.parent
NT = TEOLOGIA / "Synesis"
AR = TEOLOGIA / "Synesis_Aristoteles"
WEB = RAIZ / "web"
FAMILIA = ["synesis", "syniemi", "synetos", "asynetos"]
MARCA_REFS = " Relações em: "

ROTULOS = {
    "CONCEDE": "concede", "REMOVE": "remove", "EXERCE": "exerce",
    "APREENDE": "apreende", "RESIDE_EM": "reside em", "QUALIFICA": "qualifica",
    "ASSOCIA_SE_A": "associa-se a", "OPOE_SE_A": "opõe-se a",
    "PROCEDE_DE": "procede de", "RESULTA_EM": "resulta em",
    "IMPEDIDO_POR": "é impedido por", "MEIO_DE": "é meio de",
}
SIMETRICAS = {"ASSOCIA_SE_A", "OPOE_SE_A"}

LIVROS_NT = {
    "Mt": "Mateus", "Mc": "Marcos", "Lc": "Lucas", "Jo": "João", "At": "Atos", "Rm": "Romanos",
    "1Co": "1 Coríntios", "2Co": "2 Coríntios", "Ef": "Efésios", "Cl": "Colossenses",
    "2Tm": "2 Timóteo",
}
ORDEM_NT = ["Mt", "Mc", "Lc", "Jo", "At", "Rm", "1Co", "2Co", "Gl", "Ef", "Fp", "Cl",
            "1Ts", "2Ts", "1Tm", "2Tm", "Tt", "Fm", "Hb", "Tg", "1Pe", "2Pe", "1Jo", "2Jo",
            "3Jo", "Jd", "Ap"]


def um(valor):
    return valor[0] if isinstance(valor, list) else valor


def contar_revisoes(pasta: Path) -> int:
    arq = pasta / "revisoes.md"
    if not arq.exists():
        return 0
    # Só as tabelas de correção (Recorte | Antes | Depois e Lema | Trecho retirado). Decisões de
    # forma ambígua e trechos completados automaticamente têm tabelas próprias e não contam.
    total, contando = 0, False
    for linha in arq.read_text(encoding="utf-8").splitlines():
        if not linha.startswith("|"):
            contando = False
            continue
        if re.match(r"\| (Recorte \| Antes|Lema \| Trecho)", linha):
            contando = True
        elif contando and not linha.startswith("|---"):
            total += 1
    return total


def ler_recortes(pasta: Path) -> list[dict]:
    saida = []
    for arq in sorted((pasta / "recortes").glob("*.toml")):
        with arq.open("rb") as f:
            saida.append(tomllib.load(f))
    return saida


# ---------------------------------------------------------------------------
# Adaptadores: cada corpus para o formato comum
# ---------------------------------------------------------------------------

def ordem_verso(verso: str) -> list:
    livro, cv = verso.rsplit(" ", 1)
    cap, ver = cv.split(".")
    return [ORDEM_NT.index(livro), int(cap), int(ver), 0]


def adaptar_nt(d: dict) -> tuple[dict, list, list, dict]:
    recortes = []
    for r in ler_recortes(NT):
        t = r["texto"]
        livro = t["referencia"].split(" ")[0]
        recortes.append({
            "id": r["recorte"]["id"], "referencia": t["referencia"],
            "grupo": livro, "grupo_nome": LIVROS_NT.get(livro, livro),
            "leitura": t["pt"], "gr": t["gr"],
            "contexto_referencia": t["contexto_referencia"],
            "contexto_leitura": t["contexto_pt"], "contexto_gr": t["contexto_gr"],
            "leitura_rotulo": "Almeida Original", "gr_rotulo": "Textus Receptus",
            "ocorrencias": [{"ref": o["verso"], "forma_gr": o["forma_gr"], "lema": o["lema"],
                             "codigo": o["strong"], "morfologia": o["morfologia"]}
                            for o in r["ocorrencias"]],
            "ordem": ordem_verso(r["ocorrencias"][0]["verso"]),
        })
    itens = []
    for item in d["corpus"]:
        x = item["data"]
        itens.append({
            "id": item["id"], "recorte": item["source_ref"].lstrip("@"),
            "ref": x["verso"], "ordem": ordem_verso(x["verso"]),
            "forma_gr": x["forma_gr"], "lema": x["lema"], "termo": x["termo_pt"],
            "polaridade": x["polaridade"],
            "trecho_leitura": um(x.get("trecho_pt")), "trecho_gr": um(x.get("trecho_gr")),
            "evidencia": um(x.get("evidencia")), "nota": um(x.get("nota")),
            "cadeia": [[h["from"], h["relation"], h["to"]] for h in (x.get("chain") or [])],
        })
    lemas = {}
    for nome, o in d["ontology"].items():
        definicao, _, refs = (o.get("definicao") or "").partition(MARCA_REFS)
        lemas[nome] = {"lema_gr": o.get("lema_gr"), "codigo": o.get("strong"),
                       "glosa": o.get("glosa_pt"), "definicao": definicao.strip(),
                       "familia": nome in FAMILIA}
    corpus = {
        "id": "nt", "nome": "Novo Testamento", "nome_curto": "Bíblia",
        "titulo": "Synesis no Novo Testamento",
        "subtitulo": "Mapa exegético da família do entendimento",
        "hero_titulo": "Como a Escritura lê o entendimento",
        "hero_texto": "Todas as ocorrências de σύνεσις, συνίημι, συνετός e ἀσύνετος no Novo "
                      "Testamento, com cada palavra que o texto liga a elas e o trecho que sustenta a "
                      "ligação. O português da Almeida Original é a referência de leitura; o grego do "
                      "Textus Receptus é a âncora.",
        "lingua_leitura": "pt", "leitura_nome": "Almeida Original",
        "ref_unidade": ["versículo", "versículos"], "grupo_rotulo": "livro",
        "codigo_rotulo": "Strong",
        "nota_grego": "Grego do Textus Receptus sem acentos, como no módulo CrossWire. As formas "
                      "da família estão destacadas no grego.",
        "traducoes_titulo": "Como a Almeida traduz a família",
        "traducoes_dica": "Sem o grego, o leitor português não ligaria “néscio”, “ignorante” e "
                          "“prudente” ao entendimento. Contagem por ocorrência.",
        "decisoes": [
            "<b>Os nós são lemas gregos do próprio texto.</b> Conceitos teológicos (iluminação, "
            "endurecimento) não são nós: quando existem, aparecem como padrões de relações.",
            "<b>As definições vêm só do uso no corpus</b>, sem léxicos, grego clássico ou filosofia.",
            "<b>Nó implícito</b> só quando a gramática o exige: agente do passivo divino, sujeito "
            "oculto, referente de pronome. A evidência começa com [implícito].",
        ],
        "anotacao": "Os termos foram localizados pelos números de Strong no Textus Receptus "
                    "(σύνεσις G4907, συνίημι G4920, συνετός G4908, ἀσύνετος G801). As relações foram "
                    "anotadas com o synesis-coder e o modelo DeepSeek V4 Pro, a partir das instruções "
                    "do template, e conferidas por programa: toda ocorrência tem relação, todo nó "
                    "está no recorte ou é marcado implícito, todo trecho é cópia literal.",
        "fontes": [
            "Grego: Textus Receptus (1550/1894), módulo CrossWire TR 3.2 — CC BY-NC-SA 4.0. Números "
            "de Strong e morfologia de Robinson do mesmo módulo.",
            "Português: Almeida Original, © 2026 Sociedade Bíblica do Brasil e Luiz Henrique "
            "Menezes Fernandes. Citada em poucas passagens, para estudo.",
        ],
    }
    return corpus, recortes, itens, lemas


def adaptar_ar(d: dict) -> tuple[dict, list, list, dict]:
    sys.path.insert(0, str(AR / "ferramentas"))
    import recortes as R  # noqa: PLC0415 — ferramentas do projeto aristotélico

    brutos = ler_recortes(AR)
    obra_livro = {r["recorte"]["id"]: (r["recorte"]["obra"], r["recorte"]["livro"]) for r in brutos}
    recortes = []
    for r in brutos:
        t, rc = r["texto"], r["recorte"]
        recortes.append({
            "id": rc["id"], "referencia": t["referencia"],
            "grupo": rc["obra"], "grupo_nome": t["obra"],
            "leitura": t["en"], "gr": t["gr"],
            "contexto_referencia": t["contexto_referencia"],
            "contexto_leitura": t["contexto_en"], "contexto_gr": t["contexto_gr"],
            "leitura_rotulo": f"Tradução de {t['tradutor']}" if t["tradutor"] else "Tradução inglesa",
            "gr_rotulo": f"Grego · {t['edicao_gr']}" if t["edicao_gr"] else "Grego",
            "url": t["url"], "autenticidade": t["autenticidade"],
            "ocorrencias": [{"ref": o["bekker"], "forma_gr": o["forma_gr"], "lema": o["lema"],
                             "codigo": "", "morfologia": o["morfologia"]}
                            for o in r["ocorrencias"]],
            "ordem": R.ordem(rc["obra"], rc["livro"], r["ocorrencias"][0]["bekker"]),
        })
    itens = []
    for item in d["corpus"]:
        x = item["data"]
        rid = item["source_ref"].lstrip("@")
        obra, livro = obra_livro[rid]
        bekker = um(x["bekker"])
        itens.append({
            "id": item["id"], "recorte": rid,
            "ref": f"{obra} {bekker}", "ordem": R.ordem(obra, livro, bekker),
            "forma_gr": um(x["forma_gr"]), "lema": um(x["lema"]), "termo": um(x["termo_en"]),
            "polaridade": um(x["polaridade"]),
            "trecho_leitura": um(x.get("trecho_en")), "trecho_gr": um(x.get("trecho_gr")),
            "evidencia": um(x.get("evidencia")), "nota": um(x.get("nota")),
            "cadeia": [[h["from"], h["relation"], h["to"]] for h in (x.get("chain") or [])],
        })
    # A referência da ocorrência leva a obra (Bekker repete números entre obras sem colunas).
    for r in recortes:
        for o in r["ocorrencias"]:
            o["ref"] = f"{r['grupo']} {o['ref']}"
    lemas = {}
    for nome, o in d["ontology"].items():
        definicao, _, refs = (o.get("definicao") or "").partition(MARCA_REFS)
        lemas[nome] = {"lema_gr": o.get("lema_gr"), "codigo": "",
                       "glosa": o.get("glosa_en"), "definicao": definicao.strip(),
                       "familia": nome in FAMILIA}
    corpus = {
        "id": "ar", "nome": "Corpus aristotélico", "nome_curto": "Aristóteles",
        "titulo": "Synesis em Aristóteles",
        "subtitulo": "Mapa da família do entendimento no corpus aristotélico",
        "hero_titulo": "Como Aristóteles lê o entendimento",
        "hero_texto": "Todas as ocorrências de σύνεσις, συνίημι, συνετός e ἀσύνετος no corpus "
                      "aristotélico, inclusive nas obras de autoria discutida, com cada palavra que o "
                      "texto liga a elas e o trecho que sustenta a ligação. A tradução inglesa padrão "
                      "do leitor de John H. Boyer é a referência de leitura; o grego da edição crítica "
                      "é a âncora.",
        "lingua_leitura": "en", "leitura_nome": "tradução inglesa",
        "ref_unidade": ["passagem", "passagens"], "grupo_rotulo": "obra",
        "codigo_rotulo": "",
        "nota_grego": "Grego da edição crítica indicada, com acentos, como no leitor de Boyer. Algumas "
                      "obras usam a grafia ática antiga ξυν-. As formas da família estão destacadas.",
        "traducoes_titulo": "Como a tradução inglesa verte a família",
        "traducoes_dica": "A tradução padrão muda de obra para obra (Rackham, Ross, Smith, Jowett…). "
                          "Contagem por ocorrência.",
        "decisoes": [
            "<b>Os nós são lemas gregos do próprio texto.</b> Conceitos filosóficos de comentadores "
            "posteriores (faculdade, intelecto agente) não são nós.",
            "<b>As definições vêm só do uso no corpus aristotélico</b>, sem léxicos (LSJ, Bonitz), "
            "Bíblia, teologia ou comentadores. Não há ontologia compartilhada com o projeto bíblico.",
            "<b>Definições aristotélicas.</b> O texto define e distingue. Identidade negada em "
            "contraste explícito (“a σύνεσις não é a φρόνησις”) foi anotada como opõe-se a; mesmo "
            "domínio ou equiparação, como associa-se a; predicado adjetivo, como qualifica. É uma "
            "extensão do uso dessas relações em relação ao NT, onde a antítese é quase sempre "
            "narrativa.",
            "<b>Formas ambíguas.</b> συνιέναι, συνεῖναι e afins podem vir de συνίημι ou de σύνειμι "
            "(“estar com”, “ir junto”). Cada uma foi decidida pela leitura em contexto; as de "
            "σύνειμι (contrair-se, reunir-se, conviver) ficaram fora do corpus.",
            "<b>Nó implícito</b> só quando a gramática o exige: sujeito oculto ou referente de "
            "pronome. A evidência começa com [implícito].",
        ],
        "anotacao": "Os termos foram localizados pela análise morfológica (Morpheus) de cada palavra "
                    "no leitor de Boyer e conferidos com as contagens das páginas de lema do site; as "
                    "formas ambíguas foram decididas pela leitura em contexto. O recorte é a frase "
                    "grega da ocorrência (frases contíguas com ocorrência formam um só recorte); o "
                    "inglês foi recortado pelas âncoras de Bekker da tradução. As relações foram "
                    "anotadas com o synesis-coder e o modelo DeepSeek V4 Pro, com o mesmo conjunto "
                    "de relações e polaridades do projeto bíblico, e conferidas por programa.",
        "fontes": [
            "Grego e inglês: The Aristotle Reader, de John H. Boyer (aristotle.johnhboyer.com). "
            "Edições gregas e tradutores indicados em cada passagem. Análise morfológica: Morpheus, "
            "distribuído com o Diogenes.",
            "As traduções são citadas em poucas passagens, para estudo, com atribuição; algumas "
            "(Rackham 1926, Ross, Smith) podem estar protegidas em algumas jurisdições.",
        ],
    }
    return corpus, recortes, itens, lemas


# ---------------------------------------------------------------------------

def montar(d: dict, pasta: Path, adaptar) -> dict:
    specs = d["template"]["field_specs"]
    relacoes = specs["chain"]["relations"]
    faltando = set(relacoes) - set(ROTULOS)
    if faltando:
        raise SystemExit(f"ERRO: relação sem rótulo no exportador: {', '.join(sorted(faltando))}")

    def valores(campo):
        return {v["label"]: v["description"] for v in specs[campo]["values"]}

    corpus, recortes, itens, lemas = adaptar(d)
    recortes.sort(key=lambda r: r["ordem"])
    itens.sort(key=lambda i: (i["ordem"], i["id"]))
    usados = {n for i in itens for h in i["cadeia"] for n in (h[0], h[2])}
    sem_ontologia = sorted(usados - set(lemas))
    if sem_ontologia:
        raise SystemExit(f"ERRO ({corpus['id']}): nós sem ONTOLOGY: {', '.join(sem_ontologia)}")
    # Lemas da ontologia que nenhuma cadeia usa não entram no mapa.
    lemas = {n: l for n, l in lemas.items() if n in usados}

    ocorrencias = {(i["recorte"], i["ref"], i["forma_gr"], i["lema"]) for i in itens}
    return {
        "gerado_em": date.today().isoformat(),
        "corpus": corpus,
        "projeto": {
            "nome": d["project"]["name"],
            "descricao": " ".join(d["project"]["description"].split()),
            "versao": d["project"]["metadata"].get("version"),
            "autor": d["project"]["metadata"].get("author"),
        },
        "template": {
            "relacoes": {k: {"rotulo": ROTULOS[k], "definicao": v, "simetrica": k in SIMETRICAS}
                         for k, v in relacoes.items()},
            "polaridades": valores("polaridade"),
            "familia": valores("lema"),
        },
        "contagens": {
            "ocorrencias": len(ocorrencias),
            "recortes": len(recortes),
            "relacoes": len(itens),
            "lemas": len(lemas),
            "revisoes": contar_revisoes(pasta),
            "por_lema": Counter(o[3] for o in ocorrencias),
        },
        "familia": FAMILIA,
        "recortes": recortes,
        "itens": itens,
        "lemas": lemas,
    }


def main() -> int:
    WEB.mkdir(exist_ok=True)
    for sigla, pasta, arquivo, adaptar in (
        ("nt", NT, "synesis_nt.json", adaptar_nt),
        ("ar", AR, "synesis_ar.json", adaptar_ar),
    ):
        caminho = pasta / arquivo
        if not caminho.exists():
            print(f"ERRO: {caminho} não existe; compile o projeto antes.")
            return 1
        payload = montar(json.loads(caminho.read_text(encoding="utf-8")), pasta, adaptar)
        saida = WEB / f"dados_{sigla}.json"
        saida.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        c = payload["contagens"]
        print(f"{saida.name}: {c['relacoes']} relações, {c['ocorrencias']} ocorrências, "
              f"{c['recortes']} recortes, {c['lemas']} lemas ({saida.stat().st_size / 1024:.0f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
