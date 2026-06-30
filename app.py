import os
import uuid
from flask import (
    Flask,
    g,
    session,
    request,
    redirect,
    url_for,
    current_app,
    make_response,
    jsonify,
    flash,
)
from flask_cors import CORS
from flask_migrate import Migrate
from dotenv import load_dotenv
from datetime import timedelta, datetime, timezone
from apscheduler.schedulers.background import BackgroundScheduler
from common.file_manager import cleanup_old_files

load_dotenv()

# --- DB 모델 및 설정 임포트 ---
from models import db
from config import Config

# --- 기존 모듈 임포트 ---
from routes import register_blueprints
from ncp_service import is_valid_ncp_credentials
from routes.ncp.guards import check_auth
from ktc_service import *
from common.logger import logger

# --- Auth/Account/Admin 블루프린트 임포트 ---
from routes.auth_routes import auth_bp
from routes.account_routes import account_bp
from routes.admin_routes import admin_bp
from seeds import seed_superadmin

def create_app():
    # 정적 서빙(static_folder) 설정 제거
    app = Flask(__name__)

    # 1. Config 객체 설정
    app.config.from_object(Config)

    # 2. 데이터베이스 초기화
    db.init_app(app)
    Migrate(app, db)

    # 3. 폴더 설정 (API 업로드/다운로드용)
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    app.config["BASE_UPLOAD_DIR"] = os.path.join(BASE_DIR, "files")
    os.makedirs(app.config["BASE_UPLOAD_DIR"], exist_ok=True)

    # 4. 블루프린트 등록
    register_blueprints(app)
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(account_bp, url_prefix='/api/account')
    app.register_blueprint(admin_bp, url_prefix='/api/admin')

    # 5. CORS 설정 (Nginx 연동)
    CORS(app, supports_credentials=True)

    if not app.debug or os.environ.get('WERKZEUG_RUN_MAIN') == 'true':
        _base_upload_dir = app.config["BASE_UPLOAD_DIR"]

        def _daily_cleanup():
            cleanup_old_files(_base_upload_dir)

        scheduler = BackgroundScheduler()
        scheduler.add_job(func=_daily_cleanup, trigger="cron", hour=0, minute=0)
        scheduler.start()

    app.cli.add_command(seed_superadmin)

    return app

app = create_app()

debug_mode = os.getenv("FLASK_DEBUG") == "1"

# --- API Prefix Rewrite Middleware ---
API_V2_PREFIX = "/api"
API_V2_PROXY_PREFIXES = ("/api/ncp", "/api/ktc")

class ApiV2RewriteMiddleware:
    """/api prefix requests를 기존 내부 라우트로 매핑합니다."""
    def __init__(self, wsgi_app):
        self.wsgi_app = wsgi_app

    def __call__(self, environ, start_response):
        path = environ.get("PATH_INFO", "")
        if any(path.startswith(prefix) for prefix in API_V2_PROXY_PREFIXES):
            rewritten = path[len(API_V2_PREFIX):]
            environ["PATH_INFO"] = rewritten or "/"
        return self.wsgi_app(environ, start_response)

app.wsgi_app = ApiV2RewriteMiddleware(app.wsgi_app)

@app.before_request
def handle_api_v2_preflight():
    """기존 수동 OPTIONS 프리플라이트 처리 유지"""
    if request.path.startswith(f"{API_V2_PREFIX}/") and request.method == "OPTIONS":
        response = make_response("", 204)
        origin = request.headers.get("Origin")
        if origin:
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Credentials"] = "true"
            response.headers["Access-Control-Allow-Headers"] = (
                "Content-Type, X-Account-Id, X-Auth-Token, X-Client-App"
            )
            response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
        return response

@app.after_request
def add_local_cors_headers(response):
    """기존 수동 CORS 헤더 주입 로직 유지"""
    origin = request.headers.get("Origin")
    if origin:
        if "Access-Control-Allow-Origin" not in response.headers:
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Credentials"] = "true"
            response.headers["Access-Control-Allow-Headers"] = (
                "Content-Type, X-Account-Id, X-Auth-Token, X-Client-App"
            )
            response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
    return response

@app.before_request
def set_request_id():
    g.request_id = uuid.uuid4().hex[:8]


@app.after_request
def log_5xx_response(response):
    if response.status_code >= 500:
        logger.error(
            f"[HTTP] {request.method} {request.path} → {response.status_code}"
        )
    return response


@app.errorhandler(Exception)
def handle_unhandled_exception(e):
    logger.exception(f"[Unhandled] {request.method} {request.path}")
    from common.response import error_response
    return error_response("서버 내부 오류가 발생했습니다.", status=500)


@app.errorhandler(404)
def handle_not_found(error):
    """더 이상 index.html을 서빙하지 않고, 순수 JSON 에러를 반환합니다."""
    return jsonify({"error": f"API 엔드포인트를 찾을 수 없습니다: {request.path}"}), 404

@app.after_request
def normalize_auth_html_response(response):
    """인증 만료 시 HTML 리다이렉트를 막고 401 JSON을 반환"""
    if (
            (request.path.startswith("/ncp") or request.path.startswith("/ktc") or request.path.startswith("/api"))
            and response.status_code == 200
            and not response.direct_passthrough
    ):
        ctype = response.headers.get("Content-Type", "")
        if "text/html" in ctype:
            body = response.get_data(as_text=True)
            if "window.location.href" in body and "window.location.href = \"/api\"" in body:
                return jsonify({
                    "ok": False,
                    "error": "인증 정보가 없습니다. 다시 로그인 해주세요.",
                    "error_code": "UNAUTHORIZED",
                }), 401
    return response

@app.route("/")
def health_check():
    """헬스체크용 엔드포인트"""
    return jsonify({"status": "ok", "message": "Portal API Backend Server is running."}), 200

if __name__ == '__main__':
    if debug_mode:
        with app.app_context():
            try:
                db.create_all()
                logger.info("[개발] Database tables checked.")
            except Exception as e:
                logger.warning(f"[개발] Database connection warning: {e}")

    app.run(host="0.0.0.0", port=8000, debug=debug_mode)