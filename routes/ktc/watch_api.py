from flask import Blueprint, request, send_file
from datetime import datetime
from ktc_service.watch import get_watch_metric, export_watch_metric_excel
from ktc_service.auth_info import get_ktc_auth_info
from routes.ktc.guards import check_auth
from common.response import success_response, error_response
from common.logger import logger

ktc_watch_bp = Blueprint('ktc_watch', __name__)


# -------------------- Watch --------------------
@ktc_watch_bp.route('/metric', methods=['POST'])
def fetch_watch_metric():
    if err := check_auth(): return err
    auth_info = get_ktc_auth_info()

    body = request.get_json(silent=True) or {}
    server_name = str(body.get('serverName') or '').strip() or None

    try:
        data = get_watch_metric(auth_info, server_name_filter=server_name)
        return success_response(data=data)
    except Exception as e:
        logger.error(f"[Watch Metric 조회 실패]: {e}")
        return error_response(str(e), status=500)


@ktc_watch_bp.route('/excel', methods=['POST'])
def download_watch_excel():
    if err := check_auth(): return err

    body = request.get_json(silent=True) or {}
    items = body.get("items", [])

    date_str = body.get("date") or datetime.now().strftime("%Y-%m-%d")

    try:
        output, filename = export_watch_metric_excel(items, date_str)

        return send_file(
            output,
            as_attachment=True,
            download_name=filename,
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
    except Exception as e:
        logger.error(f"[Watch Excel 파일 생성 실패]: {e}")
        return error_response(str(e), status=500)