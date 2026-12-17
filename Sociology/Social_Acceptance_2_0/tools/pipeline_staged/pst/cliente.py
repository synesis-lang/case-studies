"""Clientes do OpenRouter: chat com JSON Schema estrito e modelo de decisão (Clef).

- A chave vem de OPENROUTER_API_KEY ou do .env do synesis-coder (bloco do
  OpenRouter, comentado), sem cópia nem impressão.
- Cache em disco chaveado pelo pedido inteiro mais a rodada: rodadas são
  independentes entre si, e reexecutar o script não gasta de novo. Duas
  configurações que fazem o MESMO pedido na mesma rodada (B e C nas etapas
  comuns) compartilham a resposta, o que isola o efeito da etapa que muda.
- Cada chamada (nova ou do cache) entra no registro com o uso ORIGINAL da
  resposta: o custo de uma configuração é o custo dela rodando sozinha.
"""

from __future__ import annotations

import hashlib
import json
import os
import threading
import time
from pathlib import Path
from typing import Any

import requests

URL_CHAT = "https://openrouter.ai/api/v1/chat/completions"
URL_DECISOES = "https://openrouter.ai/api/alpha/decisions"
ENV_CODER = Path(__file__).resolve().parents[6] / "synesis-coder" / ".env"


def chave_openrouter() -> str:
    """OPENROUTER_API_KEY, ou a SYNESIS_CODER_API_KEY do bloco OpenRouter do .env do coder."""
    if os.environ.get("OPENROUTER_API_KEY", "").strip():
        return os.environ["OPENROUTER_API_KEY"].strip()
    linhas = ENV_CODER.read_text(encoding="utf-8").splitlines()
    for i, linha in enumerate(linhas):
        if "SYNESIS_CODER_API_URL" in linha and "openrouter.ai" in linha:
            for seguinte in linhas[i + 1:i + 4]:
                s = seguinte.lstrip("# ").strip()
                if s.startswith("SYNESIS_CODER_API_KEY="):
                    return s.split("=", 1)[1].strip().strip('"').strip("'")
    raise RuntimeError(f"chave do OpenRouter não encontrada (OPENROUTER_API_KEY ou {ENV_CODER})")


class Registro:
    """Uma linha por chamada (jsonl), com contexto e uso, para a análise de custo."""

    def __init__(self, caminho: Path) -> None:
        self.caminho = caminho
        self._trava = threading.Lock()
        self.custo_novo = 0.0  # gasto real desta execução (só chamadas fora do cache)

    def anotar(self, reg: dict) -> None:
        with self._trava:
            if not reg.get("do_cache"):
                self.custo_novo += float(reg.get("custo_usd") or 0)
            with open(self.caminho, "a", encoding="utf-8") as f:
                f.write(json.dumps(reg, ensure_ascii=False) + "\n")


class OrcamentoEsgotado(RuntimeError):
    pass


class _Cache:
    def __init__(self, caminho: Path) -> None:
        self.caminho = caminho
        self.trava = threading.Lock()
        self.dados: dict[str, dict] = {}
        if caminho.exists():
            for linha in caminho.read_text(encoding="utf-8").splitlines():
                if linha.strip():
                    r = json.loads(linha)
                    self.dados[r["chave"]] = r

    def gravar(self, reg: dict) -> None:
        with self.trava:
            self.dados[reg["chave"]] = reg
            with open(self.caminho, "a", encoding="utf-8") as f:
                f.write(json.dumps(reg, ensure_ascii=False) + "\n")


def _chave(corpo: dict, rodada: int) -> str:
    texto = json.dumps({"corpo": corpo, "rodada": rodada}, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(texto.encode("utf-8")).hexdigest()[:24]


class Chat:
    """Chat do OpenRouter com `response_format: json_schema` estrito."""

    def __init__(self, modelo: str, pasta_cache: Path, registro: Registro, temperatura: float = 0.0,
                 timeout: int = 300, orcamento_usd: float | None = None) -> None:
        self.modelo, self.temperatura, self.timeout = modelo, temperatura, timeout
        self.registro, self.orcamento = registro, orcamento_usd
        self._chave = chave_openrouter()
        self._cache = _Cache(pasta_cache / f"chat_{modelo.replace('/', '_')}.jsonl")

    def json(self, sistema: str, usuario: str, schema: dict, nome: str, *, rodada: int, contexto: dict,
             max_tokens: int = 4000) -> dict | None:
        corpo = {
            "model": self.modelo, "temperature": self.temperatura, "max_tokens": max_tokens,
            "messages": [{"role": "system", "content": sistema}, {"role": "user", "content": usuario}],
            "response_format": {"type": "json_schema", "json_schema": {"name": nome, "strict": True, "schema": schema}},
            "provider": {"require_parameters": True}, "usage": {"include": True},
            # deepseek-v4-flash: sem isto o provedor pode gastar o max_tokens raciocinando
            "reasoning": {"enabled": False},
        }
        chave = _chave(corpo, rodada)
        base = {**contexto, "modelo": self.modelo, "etapa_nome": nome, "chave": chave}
        if chave in self._cache.dados:
            r = self._cache.dados[chave]
            self.registro.anotar({**base, **r["uso"], "do_cache": True, "falhou": False})
            return r["dado"]
        if self.orcamento is not None and self.registro.custo_novo >= self.orcamento:
            raise OrcamentoEsgotado(f"orçamento de US$ {self.orcamento:.2f} atingido")

        dado, uso, motivo = None, {}, ""
        for t in range(3):
            t0 = time.monotonic()
            try:
                r = requests.post(URL_CHAT, json=corpo, timeout=self.timeout,
                                  headers={"Authorization": f"Bearer {self._chave}"})
                r.raise_for_status()
                js = r.json()
                u = js.get("usage") or {}
                uso = {
                    "tokens_entrada": int(u.get("prompt_tokens") or 0),
                    "tokens_saida": int(u.get("completion_tokens") or 0),
                    "tokens_cache": int((u.get("prompt_tokens_details") or {}).get("cached_tokens") or 0),
                    "custo_usd": float(u.get("cost") or 0),
                    "latencia_s": round(time.monotonic() - t0, 2),
                    "provedor": js.get("provider", ""),
                }
                ch = js["choices"][0]
                if ch.get("finish_reason") == "length":
                    motivo = "truncada (max_tokens)"
                    raise ValueError(motivo)
                conteudo = ch["message"].get("content")
                if not conteudo:
                    motivo = "resposta vazia"
                    raise ValueError(motivo)
                dado = json.loads(conteudo)
                break
            except requests.HTTPError as exc:
                motivo = f"HTTP {exc.response.status_code}: {exc.response.text[:200]}"
            except (requests.RequestException, ValueError, KeyError, IndexError, TypeError) as exc:
                motivo = motivo or f"{type(exc).__name__}: {str(exc)[:200]}"
            # uma tentativa paga que falhou também entra no custo
            if uso:
                self.registro.anotar({**base, **uso, "do_cache": False, "falhou": True, "motivo": motivo,
                                      "tentativa": t})
                uso = {}
            time.sleep(2 * (t + 1))

        if not isinstance(dado, dict):
            self.registro.anotar({**base, "do_cache": False, "falhou": True, "motivo": motivo, "custo_usd": 0})
            return None
        self._cache.gravar({"chave": chave, "nome": nome, "rodada": rodada, "uso": uso, "dado": dado})
        self.registro.anotar({**base, **uso, "do_cache": False, "falhou": False})
        return dado


class Decisor:
    """Modelo de decisão do OpenRouter (`/api/alpha/decisions`): corpo {model, state, questions}."""

    def __init__(self, modelo: str, pasta_cache: Path, registro: Registro, timeout: int = 120,
                 orcamento_usd: float | None = None) -> None:
        self.modelo, self.timeout, self.registro, self.orcamento = modelo, timeout, registro, orcamento_usd
        self._chave = chave_openrouter()
        self._cache = _Cache(pasta_cache / f"decisor_{modelo.replace('/', '_')}.jsonl")

    def decidir(self, state: str, questoes: dict[str, dict], *, rodada: int, contexto: dict) -> dict[str, Any] | None:
        corpo = {"model": self.modelo, "state": state, "questions": questoes}
        # o decisor é determinístico: a rodada entra na chave só para manter rodadas independentes no registro
        chave = _chave(corpo, 0)
        base = {**contexto, "modelo": self.modelo, "etapa_nome": "decisao", "chave": chave}
        if chave in self._cache.dados:
            r = self._cache.dados[chave]
            self.registro.anotar({**base, **r["uso"], "do_cache": True, "falhou": False})
            return r["resposta"]
        if self.orcamento is not None and self.registro.custo_novo >= self.orcamento:
            raise OrcamentoEsgotado(f"orçamento de US$ {self.orcamento:.2f} atingido")
        resposta, uso, motivo = None, {}, ""
        for t in range(3):
            t0 = time.monotonic()
            try:
                r = requests.post(URL_DECISOES, json=corpo, timeout=self.timeout,
                                  headers={"Authorization": f"Bearer {self._chave}"})
                r.raise_for_status()
                js = r.json()
                u = js.get("usage") or {}
                uso = {"tokens_entrada": int(u.get("prompt_tokens") or u.get("input_tokens") or 0),
                       "tokens_saida": 0, "tokens_cache": 0, "custo_usd": float(u.get("cost") or 0),
                       "latencia_s": round(time.monotonic() - t0, 2)}
                resposta = js["answers"]
                break
            except requests.HTTPError as exc:
                motivo = f"HTTP {exc.response.status_code}: {exc.response.text[:200]}"
            except (requests.RequestException, ValueError, KeyError) as exc:
                motivo = f"{type(exc).__name__}: {str(exc)[:200]}"
            time.sleep(2 * (t + 1))
        if resposta is None:
            self.registro.anotar({**base, "do_cache": False, "falhou": True, "motivo": motivo, "custo_usd": 0})
            return None
        self._cache.gravar({"chave": chave, "uso": uso, "resposta": resposta})
        self.registro.anotar({**base, **uso, "do_cache": False, "falhou": False})
        return resposta
