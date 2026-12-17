"""Teste do Estudo_Pipeline_por_Tipo_de_Campo no Social Acceptance v2.9.

Só leitura do template, do projeto e do código do synesis-coder. Tudo o que é
gerado fica em ./saida/.

    python rodar.py --amostra                 # sorteia e grava saida/amostra.json (sem custo)
    python rodar.py --plano                   # valida o plano e grava os prompts de cada etapa (sem custo)
    python rodar.py --configs A0 B --rodadas 1 --refs 2     # teste curto
    python rodar.py                           # A0, A1, B, C × 3 rodadas na amostra
    python analisar.py                        # métricas e relatório

Modelos (OpenRouter, chave do .env do synesis-coder): chat deepseek/deepseek-v4-flash,
decisor cloudflare/clef-flash.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))

from pst import plano as pl  # noqa: E402
from pst import projeto as pj  # noqa: E402
from pst.cliente import Chat, Decisor, OrcamentoEsgotado, Registro  # noqa: E402
from pst.executor import Etapas, gravar, rodar_unica  # noqa: E402

SAIDA = AQUI / "saida"
CONFIGS = ("A0", "A1", "B", "C")  # C depois de B: reaproveita as chamadas comuns da mesma rodada


def preparar_amostra(n: int, semente: int, refazer: bool) -> dict:
    caminho = SAIDA / "amostra.json"
    if caminho.exists() and not refazer:
        return json.loads(caminho.read_text(encoding="utf-8"))
    am = pj.sortear(n, semente, pj.abstracts(), pj.anotacoes_campanha())
    am["assinatura_template"] = pj.assinatura_template()
    SAIDA.mkdir(parents=True, exist_ok=True)
    caminho.write_text(json.dumps(am, ensure_ascii=False, indent=1), encoding="utf-8")
    return am


def inspecionar_plano(ctx: dict, plano: dict, ref: str, abstract: str) -> None:
    """Grava o system prompt de cada etapa e o da chamada única, com tamanhos. Sem chamadas."""
    from synesis_coder.prompt_builder import build_abstract_values_prompt

    pasta = SAIDA / "plano"
    pasta.mkdir(parents=True, exist_ok=True)
    unica = build_abstract_values_prompt(ctx, ref, abstract)[0]["content"]
    (pasta / "A0_system.txt").write_text(unica, encoding="utf-8")
    (pasta / "A1_roteiro.txt").write_text(pl.roteiro(plano), encoding="utf-8")
    linhas = [f"A0 (chamada única): {len(unica):,} caracteres de system"]
    for et in plano["etapas"]:
        txt = pl.texto_regras(ctx, et["regras"])
        (pasta / f"{et['id']}_regras.txt").write_text(txt, encoding="utf-8")
        linhas.append(f"{et['id']} {et['objetivo']:<14} campos={','.join(et['campos']) or et.get('subdecisao', '')}"
                      f"  regras={','.join(c + ('' if p == 'completo' else f'[{p}]') for c, p in et['regras'])}"
                      f"  {len(txt):,} caracteres")
    segs = pj.segmentar(abstract)
    (pasta / f"segmentos_{ref}.txt").write_text(pj.texto_marcado(segs), encoding="utf-8")
    linhas.append(f"segmentação de {ref}: {len(segs)} frases (ver segmentos_{ref}.txt)")
    (pasta / "resumo.txt").write_text("\n".join(linhas) + "\n", encoding="utf-8")
    print("\n".join(linhas))
    print(f"prompts gravados em {pasta}")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--amostra", action="store_true", help="só sorteia a amostra")
    ap.add_argument("--refazer-amostra", action="store_true")
    ap.add_argument("--plano", action="store_true", help="só valida o plano e grava os prompts")
    ap.add_argument("--n", type=int, default=10)
    ap.add_argument("--semente", type=int, default=20261013)
    ap.add_argument("--configs", nargs="+", default=list(CONFIGS), choices=CONFIGS)
    ap.add_argument("--rodadas", type=int, default=3)
    ap.add_argument("--refs", type=int, default=None, help="usar só as N primeiras refs da amostra")
    ap.add_argument("--modelo", default="deepseek/deepseek-v4-flash")
    ap.add_argument("--decisor", default="cloudflare/clef-flash")
    ap.add_argument("--temperatura", type=float, default=0.0, help="0.0 = padrão de geração do coder")
    ap.add_argument("--workers", type=int, default=5)
    ap.add_argument("--orcamento", type=float, default=3.0, help="para ao gastar US$ X nesta execução")
    args = ap.parse_args()

    am = preparar_amostra(args.n, args.semente, args.refazer_amostra)
    print(f"amostra: {len(am['refs'])} refs de {am['candidatas']} candidatas (semente {am['semente']}): "
          f"{', '.join(am['refs'])}")
    if am.get("assinatura_template") != pj.assinatura_template():
        print("AVISO: o template mudou desde o sorteio da amostra")
    if args.amostra:
        return

    ctx = pj.carregar_ctx()
    plano = pl.carregar()
    erros = pl.validar(plano, ctx)
    if erros:
        print("PLANO INVÁLIDO:\n  " + "\n  ".join(erros))
        sys.exit(1)
    resumos = pj.abstracts()
    refs = am["refs"][: args.refs] if args.refs else am["refs"]
    if args.plano:
        print("plano válido: todos os campos SOURCE/ITEM cobertos, dependências em ordem")
        inspecionar_plano(ctx, plano, refs[0], resumos[refs[0]])
        return

    SAIDA.mkdir(parents=True, exist_ok=True)
    (SAIDA / "cache").mkdir(exist_ok=True)
    registro = Registro(SAIDA / "chamadas.jsonl")
    chat = Chat(args.modelo, SAIDA / "cache", registro, temperatura=args.temperatura, orcamento_usd=args.orcamento)
    decisor = Decisor(args.decisor, SAIDA / "cache", registro, orcamento_usd=args.orcamento)
    meta = {"modelo": args.modelo, "decisor": args.decisor, "temperatura": args.temperatura,
            "rodadas": args.rodadas, "configs": args.configs, "refs": refs,
            "assinatura_template": pj.assinatura_template(), "inicio": time.strftime("%Y-%m-%d %H:%M:%S")}
    (SAIDA / "execucao.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")

    def tarefa(config: str, rodada: int, ref: str) -> dict:
        t0 = time.monotonic()
        if config in ("A0", "A1"):
            est = rodar_unica(ctx, plano, chat, ref, resumos[ref], rodada, config)
        else:
            est = Etapas(ctx, plano, chat, decisor if config == "C" else None, config).rodar(ref, resumos[ref], rodada)
        est["duracao_s"] = round(time.monotonic() - t0, 1)
        gravar(est, SAIDA / config / f"r{rodada}")
        return est

    try:
        for config in [c for c in CONFIGS if c in args.configs]:
            for rodada in range(1, args.rodadas + 1):
                with ThreadPoolExecutor(args.workers) as ex:
                    futuros = {ex.submit(tarefa, config, rodada, ref): ref for ref in refs}
                    ok = 0
                    for f in as_completed(futuros):
                        try:
                            est = f.result()
                            ok += bool(est.get("compilou"))
                        except OrcamentoEsgotado:
                            raise
                        except Exception as exc:  # noqa: BLE001 — uma ref quebrada não derruba a rodada
                            print(f"  ERRO {config} r{rodada} {futuros[f]}: {type(exc).__name__}: {exc}")
                print(f"{config} r{rodada}: {ok}/{len(refs)} compilaram | gasto novo acumulado "
                      f"US$ {registro.custo_novo:.4f}")
    except OrcamentoEsgotado as exc:
        print(f"PARADO: {exc}")
    print(f"gasto novo nesta execução: US$ {registro.custo_novo:.4f}. Rode `python analisar.py`.")


if __name__ == "__main__":
    main()
