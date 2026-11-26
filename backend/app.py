from __future__ import annotations

from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS

from SHARESPHERE.backend.config import ROOT, Config
from SHARESPHERE.backend.db import close_db, fail, init_pool
from SHARESPHERE.backend.routes import admin, auth, donations, impact, notifications, pickups
from SHARESPHERE.backend.routes import (
    requests,
)


def create_app() -> Flask:
    app = Flask(__name__, static_folder=None)
    app.config.from_object(Config)
    origins = [origin.strip() for origin in Config.CORS_ORIGIN.split(",") if origin.strip()]
    if "http://127.0.0.1:5173" not in origins:
        origins.append("http://127.0.0.1:5173")
    CORS(app, origins=origins, supports_credentials=True)

    init_pool(app)
    app.teardown_appcontext(close_db)

    for blueprint in (
        auth.bp,
        donations.bp,
        requests.bp,
        pickups.bp,
        notifications.bp,
        impact.bp,
        admin.bp,
    ):
        app.register_blueprint(blueprint, url_prefix="/api")

    app.config["MAX_CONTENT_LENGTH"] = Config.MAX_UPLOAD_MB * 1024 * 1024 * 4

    @app.errorhandler(413)
    def too_large(_error):
        return fail("Uploaded files are too large.", 413)

    @app.errorhandler(404)
    def not_found(_error):
        if _error.description and str(_error.description).startswith("The requested URL was not found"):
            return fail("Resource not found.", 404)
        return fail("Not found.", 404)

    @app.route("/api/health")
    def health():
        return jsonify({"success": True, "status": "ok", "service": "ShareSphere"})

    @app.route("/uploads/<path:filename>")
    def uploaded_file(filename):
        return send_from_directory(Config.UPLOAD_FOLDER, filename)

    dist = ROOT / "frontend" / "dist"
    if dist.exists():

        @app.route("/", defaults={"path": ""})
        @app.route("/<path:path>")
        def spa(path):
            target = dist / path
            if path and target.is_file():
                return send_from_directory(dist, path)
            return send_from_directory(dist, "index.html")

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
