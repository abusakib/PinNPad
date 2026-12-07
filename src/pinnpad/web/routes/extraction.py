# SPDX-License-Identifier: MIT
"""Dispatch extraction to the requested provider."""
import os
import subprocess

from flask import Blueprint, jsonify, request

from pinnpad.config import load_cfg
from pinnpad.integrations.anthropic import run_api
from pinnpad.integrations.claude import run_claude_code
from pinnpad.integrations.codex import run_codex
from pinnpad.integrations.tools import claude_cli, codex_cli
from pinnpad.paths import WORK
from pinnpad.services.extraction import save_extra_images
from pinnpad.services.pdf import pdf_path


bp = Blueprint("extraction", __name__)


@bp.post("/api/extract")
def extract():
    body = request.get_json(force=True)
    pdf = pdf_path(body.get("id"))
    mode = body.get("mode", "claude_code")
    extra = save_extra_images(body.get("images") or [], os.path.dirname(pdf) if pdf else WORK)
    try:
        if mode == "claude_code":
            if not claude_cli():
                return jsonify(error="Claude Code is not installed. In PinNPad Studio: Settings > AI connections > Install."), 400
            data = run_claude_code(body["prompt"], pdf, body.get("pages", []), body.get("task", "part"), extra, body.get("zoom"))
        elif mode == "codex":
            if not codex_cli():
                return jsonify(error="Codex CLI is not installed. In PinNPad Studio: Settings > AI connections > Install (no npm needed)."), 400
            data = run_codex(body["prompt"], pdf, body.get("pages", []), body.get("task", "part"), extra, body.get("zoom"))
        else:
            data = run_api(body["prompt"], pdf, body.get("pages", []),
                           load_cfg().get("model", "claude-sonnet-5-5"))
        return jsonify(data=data)
    except subprocess.TimeoutExpired:
        return jsonify(error="The AI took longer than 20 minutes."), 504
    except Exception as e:
        return jsonify(error=str(e)), 500
