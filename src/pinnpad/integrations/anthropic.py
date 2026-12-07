# SPDX-License-Identifier: MIT
"""Run Anthropic API extraction."""
import base64
import json
import os
import urllib.error
import urllib.parse
import urllib.request

from pinnpad.config import load_cfg
from pinnpad.services.extraction import parse_json


def run_api(prompt, pdf, pages, model):
    key = os.environ.get("ANTHROPIC_API_KEY") or load_cfg().get("api_key")
    if not key:
        raise RuntimeError("No API key. Set ANTHROPIC_API_KEY or enter a key in Settings.")
    with open(pdf, "rb") as fh:
        data = base64.b64encode(fh.read()).decode()
    body = {"model": model, "max_tokens": 8000,
            "messages": [{"role": "user", "content": [
                {"type": "document", "source": {"type": "base64", "media_type": "application/pdf", "data": data}},
                {"type": "text", "text": prompt + "\n\nThe full datasheet PDF is attached."}]}]}
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=json.dumps(body).encode(),
                                 headers={"x-api-key": key, "anthropic-version": "2023-06-01",
                                          "content-type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=600) as r:
            out = json.load(r)
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"API error {e.code}: {e.read().decode()[:300]}")
    text = "".join(b.get("text", "") for b in out.get("content", []) if b.get("type") == "text")
    return parse_json(text)
