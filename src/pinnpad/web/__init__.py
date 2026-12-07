# SPDX-License-Identifier: MIT
"""Configure the local Studio HTTP application."""
import os

from flask import Flask, jsonify

from pinnpad.paths import WORK
from pinnpad.services.library import PartNotFound
from pinnpad.services.pdf import DocumentNotFound, InvalidDocumentID, PDFReadError
from pinnpad.web.routes import assets, eda, export, extraction, library, models, pdf, search, settings
from pinnpad.web.security import only_studio_window


def create_app(config=None):
    app = Flask(__name__, static_folder=None)
    app.config["MAX_CONTENT_LENGTH"] = 80 * 1024 * 1024
    if config:
        app.config.update(config)
    os.makedirs(WORK, exist_ok=True)
    app.before_request(only_studio_window)
    for module in (assets, eda, export, extraction, library, models, pdf, search, settings):
        app.register_blueprint(module.bp)

    @app.errorhandler(PDFReadError)
    def unreadable_pdf(error):
        return jsonify(error=str(error)), 400

    @app.errorhandler(InvalidDocumentID)
    def invalid_id(error):
        return "Invalid document ID", 400

    @app.errorhandler(PartNotFound)
    @app.errorhandler(DocumentNotFound)
    def missing_file(error):
        return "Not found", 404

    return app
