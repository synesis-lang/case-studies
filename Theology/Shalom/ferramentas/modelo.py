"""Pergunta ao modelo de modelo.toml com resposta em JSON obrigatório."""
import json
import os
import tomllib
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

PROJETO = Path(__file__).resolve().parent.parent
CFG = tomllib.loads((PROJETO / "modelo.toml").read_text(encoding="utf-8"))["anotacao"]


def perguntar(sistema: str, texto: str, esquema: dict, raciocinio: str = "none", max_tokens: int = 6000):
    corpo = {"model": CFG["modelo"], "temperature": 0, "max_tokens": max_tokens,
             "messages": [{"role": "system", "content": sistema}, {"role": "user", "content": texto}],
             "chat_template_kwargs": {"reasoning_effort": "off" if raciocinio == "none" else raciocinio, "enable_thinking": raciocinio != "none"},
             "response_format": {"type": "json_schema", "json_schema": {"name": "r", "strict": True, "schema": esquema}}}
    cab = {"Content-Type": "application/json"}
    if CFG["chave_em"]:
        cab["Authorization"] = "Bearer " + os.environ[CFG["chave_em"]]
    for tentativa in range(3):
        try:
            req = urllib.request.Request(CFG["url"].rstrip("/") + "/v1/chat/completions", json.dumps(corpo).encode(), cab)
            with urllib.request.urlopen(req, timeout=600) as r:
                return json.loads(json.loads(r.read())["choices"][0]["message"]["content"])
        except Exception as e:  # noqa: BLE001
            erro, corpo["temperature"] = e, 0.3
    print("sem resposta:", erro)
    return None


def em_paralelo(f, itens):
    with ThreadPoolExecutor(CFG["paralelo"]) as ex:
        return list(ex.map(f, itens))
