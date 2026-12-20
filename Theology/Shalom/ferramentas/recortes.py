"""Cria os recortes do estudo a partir do texto hebraico: um TOML por versículo com palavra da raiz שׁלם.

    python ferramentas/recortes.py            # só o relatório da contagem
    python ferramentas/recortes.py gravar     # recortes/*.toml e nos.json

A contagem é feita no hebraico (MACULA Hebrew, texto massorético de Leningrado), pelo número de Strong de cada
palavra; a King James Version só fornece o texto de leitura. Os dois textos numeram alguns versículos de modo
diferente (títulos dos Salmos, Joel, Malaquias...): o alinhamento vem de VerseMap.xml. O versículo do estudo é
sempre o da KJV; o número hebraico fica registrado quando difere.
"""
from __future__ import annotations

import collections
import csv
import json
import re
import sys
import tomllib
import unicodedata
import zipfile
from pathlib import Path

from hebraico import limpar, no, transliterar

PROJETO = Path(__file__).resolve().parent.parent
CACHE = PROJETO / ".cache"
CFG = tomllib.loads((PROJETO / "fontes.toml").read_text(encoding="utf-8"))
FAMILIA = {f["strong"].lstrip("H"): f["lema"] for f in CFG["familia"]}
JANELA = 3
PONTUAR = {"הלך": "הָלַךְ", "נוח": "נוּחַ", "מרר": "מָרַר"}     # lemas que a fonte traz sem vogais

# USX, sigla do estudo, OSIS (VerseMap), nome
LIVROS = [tuple(l.split("|")) for l in """GEN|Gn|Gen|Gênesis
EXO|Ex|Exod|Êxodo
LEV|Lv|Lev|Levítico
NUM|Nm|Num|Números
DEU|Dt|Deut|Deuteronômio
JOS|Js|Josh|Josué
JDG|Jz|Judg|Juízes
RUT|Rt|Ruth|Rute
1SA|1Sm|1Sam|1 Samuel
2SA|2Sm|2Sam|2 Samuel
1KI|1Rs|1Kgs|1 Reis
2KI|2Rs|2Kgs|2 Reis
1CH|1Cr|1Chr|1 Crônicas
2CH|2Cr|2Chr|2 Crônicas
EZR|Ed|Ezra|Esdras
NEH|Ne|Neh|Neemias
EST|Et|Esth|Ester
JOB|Jó|Job|Jó
PSA|Sl|Ps|Salmos
PRO|Pv|Prov|Provérbios
ECC|Ec|Eccl|Eclesiastes
SNG|Ct|Song|Cantares
ISA|Is|Isa|Isaías
JER|Jr|Jer|Jeremias
LAM|Lm|Lam|Lamentações
EZK|Ez|Ezek|Ezequiel
DAN|Dn|Dan|Daniel
HOS|Os|Hos|Oseias
JOL|Jl|Joel|Joel
AMO|Am|Amos|Amós
OBA|Ob|Obad|Obadias
JON|Jn|Jonah|Jonas
MIC|Mq|Mic|Miqueias
NAM|Na|Nah|Naum
HAB|Hc|Hab|Habacuque
ZEP|Sf|Zeph|Sofonias
HAG|Ag|Hag|Ageu
ZEC|Zc|Zech|Zacarias
MAL|Ml|Mal|Malaquias""".splitlines()]
SIGLA = {u: s for u, s, _, _ in LIVROS}
OSIS = {o: u for u, _, o, _ in LIVROS}
CLASSE = {"noun": "subst.", "verb": "verbo", "adjective": "adj.", "pronoun": "pron.", "adverb": "adv."}


# --- King James Version -----------------------------------------------------------------------------------------

def _limpa_kjv(s: str) -> str:
    s = re.sub(r"\\f .*?\\f\*|\\x .*?\\x\*", "", s, flags=re.S)
    s = re.sub(r"(?m)^\\(?:s\d?|r|ms\d?|qa|d|cl|cp|sp) .*$", "", s)
    s = re.sub(r"\\\+?w ([^|\\]*)\|[^\\]*\\\+?w\*", r"\1", s)
    s = re.sub(r"\\\+?[a-z]+\d?\*?", "", s)
    s = s.replace("¶", "").replace("’", "'").replace("‘", "'").replace("[", "").replace("]", "")
    return re.sub(r"\s+([,;:.!?])", r"\1", re.sub(r"\s+", " ", s)).strip()


def ler_kjv() -> dict:
    """{(USX, cap, ver): (texto, [(termo, {strong})])}"""
    saida = {}
    with zipfile.ZipFile(CACHE / CFG["kjv"]["arquivo"]) as z:
        for nome in z.namelist():
            m = re.search(r"\d\d-(\w{3})eng", nome)
            if not m or m[1] not in SIGLA:
                continue
            partes = re.split(r"\\c (\d+)", z.read(nome).decode("utf-8-sig"))
            for i in range(1, len(partes), 2):
                vs = re.split(r"\\v (\d+) ", partes[i + 1])
                for j in range(1, len(vs), 2):
                    tags = [(w.strip(), set(re.findall(r"H0*(\d+)", s))) for w, s in
                            re.findall(r'\\\+?w ([^|\\]+)\|strong="([^"]+)"', vs[j + 1])]
                    saida[(m[1], int(partes[i]), int(vs[j]))] = (_limpa_kjv(vs[j + 1]), tags)
    return saida


# --- Hebraico ---------------------------------------------------------------------------------------------------

def ler_hebraico() -> dict:
    """{(USX, cap, ver): [morfemas]} na numeração hebraica."""
    versos = collections.OrderedDict()
    with (CACHE / CFG["macula"]["arquivo"]).open(encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE):
            ref, palavra = r["ref"].split("!")
            livro, cv = ref.split(" ")
            r["palavra"] = int(palavra)
            versos.setdefault((livro, *map(int, cv.split(":"))), []).append(r)
    return versos


def ler_alinhamento() -> dict:
    """{verso hebraico: verso da KJV}, só os que diferem."""
    xml = (CACHE / CFG["versos"]["arquivo"]).read_text(encoding="utf-8")
    saida = {}
    for w, k in re.findall(r'<verse wlc="([^"]+)" kjv="([^"]+)"', xml):
        (wl, wc, wv), (kl, kc, kv) = (re.sub(r"!.*", "", x).split(".") for x in (w, k))
        saida.setdefault((OSIS[wl], int(wc), int(wv)), (OSIS[kl], int(kc), int(kv)))
    return saida


def strong_de(m: dict) -> str:
    return re.sub(r"\D", "", m["strongnumberx"]).lstrip("0")


def da_familia(m: dict) -> str | None:
    return FAMILIA.get(strong_de(m)) if m["pos"] in ("noun", "verb", "adjective") and m["type"] != "proper" else None


def eh_no(m: dict) -> bool:
    return m["pos"] in ("noun", "verb", "adjective") and "numeral" not in m["type"] and "number" not in m["type"] + m["morph"]


def palavras_de(morfemas: list[dict]) -> list[list[dict]]:
    g = collections.OrderedDict()
    for m in morfemas:
        g.setdefault(m["palavra"], []).append(m)
    return list(g.values())


def forma(p: list[dict]) -> str:
    return limpar("".join(m["text"] for m in p))


def tokens(morfemas: list[dict]) -> list[tuple[int, str]]:
    """[(número da palavra, forma com o maqqef)], na ordem do versículo."""
    return [(p[0]["palavra"], forma(p) + ("־" if "־" in p[-1]["after"] else "")) for p in palavras_de(morfemas)]


def texto_he(morfemas: list[dict]) -> str:
    return re.sub("־ ", "־", " ".join(x for _, x in tokens(morfemas))) + "׃"


def nomear_nos(morfemas) -> dict:
    """{(strong, lema, classe): nome}: o lema transliterado; homógrafos ganham _v, _a ou o número de Strong."""
    vezes, familia = collections.Counter(), {}
    for m in morfemas:
        if eh_no(m):
            k = (strong_de(m), limpar(m["stronglemma"]), m["pos"])
            vezes[k] += 1
            familia[k] = da_familia(m)
    # O mesmo número com grafias diferentes do lema é um só nó: fica a grafia vocalizada mais frequente.
    melhor = {}
    for k in vezes:
        g = (k[0], k[2])
        ordem = (bool(re.search("[\u05b0-\u05bb\u05c7]", k[1])), vezes[k])
        if g not in melhor or ordem > melhor[g][0]:
            melhor[g] = (ordem, k)
    canon = {k: melhor[(k[0], k[2])][1] for k in vezes}
    nomes, grupos = {}, collections.defaultdict(list)
    for k in dict.fromkeys(canon.values()):
        fam = familia[k]
        if fam:
            nomes[k] = fam
        else:
            grupos[no(k[1]) or "h" + k[0]].append(k)
    for base, ks in grupos.items():
        ks.sort(key=lambda k: ({"noun": 0, "verb": 1, "adjective": 2}[k[2]], int(k[0])))
        vistos = set(FAMILIA.values())
        for k in ks:
            opcoes = [base, base + {"noun": "_n", "verb": "_v", "adjective": "_a"}[k[2]], f"{base}_h{k[0]}"]
            nomes[k] = next(o for o in opcoes if o not in vistos)
            vistos.add(nomes[k])
    return {k: nomes[c] for k, c in canon.items()}, {nomes[c]: c for c in canon.values()}


def q(s) -> str:
    return '"' + str(s).replace("\\", "\\\\").replace('"', '\\"') + '"'


def main() -> int:
    he, kjv, mapa = ler_hebraico(), ler_kjv(), ler_alinhamento()
    contagem, versos = collections.Counter(), []
    for v, ms in he.items():
        fs = [da_familia(m) for m in ms]
        if any(fs):
            versos.append(v)
            contagem.update(f for f in fs if f)
    for f in CFG["familia"]:
        print(f"{f['lema']:11} {f['strong']:6} {contagem[f['lema']]:4}")
    print(f"total {sum(contagem.values())} ocorrências em {len(versos)} versículos")
    if "gravar" not in sys.argv:
        return 0

    chaves = list(he)
    pos = {v: i for i, v in enumerate(chaves)}
    por_id = {m["xml:id"].lstrip("o"): m for ms in he.values() for m in ms}
    def janela(v):
        return [chaves[j] for j in range(max(0, pos[v] - JANELA), min(len(chaves), pos[v] + JANELA + 1)) if chaves[j][0] == v[0]]
    nomes, donos = nomear_nos(m for v in versos for w in janela(v) for m in he[w])
    def nome(m):
        return nomes.get((strong_de(m), limpar(m["stronglemma"]), m["pos"]))
    def por_ref(ids):
        achados = []
        for i in re.findall(r"\d{12}", ids or ""):
            m = por_id.get(i)
            if m is None:
                continue
            k = (strong_de(m), limpar(m["stronglemma"]), m["pos"])
            if eh_no(m) and k not in nomes:          # referente fora da janela
                igual = next((nomes[o] for o in nomes if o[0] == k[0] and o[2] == k[2]), None)
                base = no(k[1]) or "h" + k[0]
                nomes[k] = igual or (base if base not in donos else f"{base}_h{k[0]}")
                donos.setdefault(nomes[k], k)
            if nomes.get(k) and nomes[k] not in achados:
                achados.append(nomes[k])
        return achados

    destino = PROJETO / "recortes"
    escritos, avisos, sem_termo = set(), [], 0
    for v in versos:
        k = mapa.get(v, v)
        if k not in kjv:
            avisos.append(f"{v}: sem verso na KJV ({k})")
            continue
        ingles, tags = kjv[k]
        sig = f"{SIGLA[k[0]]} {k[1]}.{k[2]}"
        rid = re.sub(r"[^a-z0-9]+", "_", unicodedata.normalize("NFD", sig).encode("ascii", "ignore").decode().lower())
        viz = janela(v)
        ctx_k = list(dict.fromkeys(mapa.get(w, w) for w in viz))
        ctx = " ".join(f"({c[2]}) {kjv[c][0]}" for c in ctx_k if c in kjv)
        ref_ctx = f"{SIGLA[k[0]]} {ctx_k[0][1]}.{ctx_k[0][2]}-" + (f"{ctx_k[-1][1]}." if ctx_k[-1][1] != ctx_k[0][1] else "") + f"{ctx_k[-1][2]}"

        linhas, ocs, implicitos, morf = [], [], [], []
        usados = collections.Counter()
        for p in palavras_de(he[v]):
            f = forma(p)
            for m in p:
                fam, n = da_familia(m), nome(m) if eh_no(m) else None
                extra = []
                if m["pos"] == "verb":
                    papeis = dict(re.findall(r"(A\d):([\d;]+)", (m["frame"] or "").replace(" ", "")))
                    suj = por_ref(m["subjref"]) or por_ref(papeis.get("A0", ""))
                    if suj:
                        extra.append("sujeito: " + ", ".join(suj))
                        implicitos += suj
                    obj = por_ref(papeis.get("A1", ""))
                    if obj:
                        extra.append("objeto: " + ", ".join(obj))
                        implicitos += obj
                elif m["pos"] in ("suffix", "pronoun"):
                    quem = por_ref(m["participantref"])
                    if quem:
                        linhas.append(f"{m['palavra']} | {transliterar(f)} | pronome '{m['gloss'].replace('.', ' ')}' = {', '.join(quem)}")
                        implicitos += quem
                if n:
                    sufixo = any(x["pos"] == "suffix" for x in p)
                    morf.append(f"{m['palavra']} {n} {m['morph']}{' sufixo' if sufixo else ''}")
                    linhas.append(f"{m['palavra']} | {transliterar(f)} | NÓ {n} | {CLASSE[m['pos']]} | {(m['gloss'] or m['english']).replace('.', ' ')}"
                                  + (" | " + "; ".join(extra) if extra else ""))
                if fam:
                    s = strong_de(m)
                    cand = [w for w, ss in tags if s in ss]
                    termo = cand[usados[s]] if len(cand) == sum(strong_de(x) == s and bool(da_familia(x)) for x in he[v]) else ""
                    usados[s] += 1
                    sem_termo += not termo
                    ocs.append((m["palavra"], f, transliterar(f), fam, "H" + s, m["morph"], termo, m["gloss"].replace(".", " ")))
        vistos = {l.split("NÓ ")[1].split(" |")[0] for l in linhas if "NÓ " in l}
        fora = sorted(set(implicitos) - vistos)
        pessoas = sorted({nome(m) for w in viz if w != v for m in he[w] if m["type"] == "proper" and nome(m)} - vistos - set(fora))
        t = [f"# Recorte {sig} — gerado por ferramentas/recortes.py; não edite os textos à mão.", "[recorte]",
             f"id = {q(rid)}", f"versos = {q(sig)}", f"passage = {q(f'{k[0].title() if not k[0][0].isdigit() else k[0][0] + k[0][1:].title()} {k[1]}:{k[2]}')}",
             f"contexto = {q(ref_ctx)}", f"verso_hebraico = {q(f'{v[1]}.{v[2]}' if v != k else '')}", 'observacao = ""', "",
             "[texto]", f"referencia = {q(sig)}", f"kjv = {q(ingles)}", f"he = {q(texto_he(he[v]))}",
             f"translit = {q(' '.join(transliterar(forma(p)) for p in palavras_de(he[v])))}",
             f"contexto_referencia = {q(ref_ctx)}", f"contexto_kjv = {q(ctx)}", "",
             "[palavras]", "lista = [", *[f"    {q(l)}," for l in linhas], "]",
             f"referentes_fora_do_verso = [{', '.join(map(q, fora))}]", f"nomes_no_contexto = [{', '.join(map(q, pessoas))}]", "",
             "[analise]", f"formas = [{', '.join(q(f'{n} {x}') for n, x in tokens(he[v]))}]", f"morfologia = [{', '.join(map(q, morf))}]", ""]
        for n, f, tr, fam, s, morf, termo, glosa in ocs:
            t += ["[[ocorrencias]]", f"verso = {q(sig)}", f"palavra = {n}", f"forma_he = {q(f)}", f"translit = {q(tr)}", f"lema = {q(fam)}",
                  f"strong = {q(s)}", f"morfologia = {q(morf)}", f"termo_kjv = {q(termo)}", f"glosa = {q(glosa)}", ""]
        if rid in escritos:
            # dois versos hebraicos num só da KJV
            avisos.append(f"{sig}: dois versos hebraicos; o segundo fica em {rid}b")
            rid += "b"
            t = [l.replace(f'id = "{rid[:-1]}"', f'id = "{rid}"') for l in t]
        escritos.add(rid)
        tmp = destino / f"{rid}.tmp"
        tmp.write_text("\n".join(t), encoding="utf-8", newline="\n")
        tmp.replace(destino / f"{rid}.toml")
    for velho in destino.glob("*.toml"):
        if velho.stem not in escritos:
            velho.unlink()
    inv = {}
    for n, (s, lema, classe) in donos.items():
        inv[n] = {"strong": "H" + s, "he": PONTUAR.get(lema, lema), "classe": classe}
    for f in CFG["familia"]:
        inv[f["lema"]] = {"strong": f["strong"], "he": f["he"], "classe": f["classe"]}
    (PROJETO / "nos.json").write_text(json.dumps(dict(sorted(inv.items())), ensure_ascii=False, indent=0) + "\n", encoding="utf-8", newline="\n")
    print(f"{len(list(destino.glob('*.toml')))} recortes; {len(inv)} nós possíveis; {sem_termo} ocorrências sem termo da KJV automático")
    print(*avisos, sep="\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
