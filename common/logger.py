# common/logger.py
import logging
import os
from datetime import datetime, timezone, timedelta
from flask import has_request_context, request
from logging.handlers import TimedRotatingFileHandler
from config import Config

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOG_DIR = os.path.join(BASE_DIR, "logs")
os.makedirs(LOG_DIR, exist_ok=True)

LOG_FILE_PATH       = os.path.join(LOG_DIR, "api.log")
ERROR_LOG_FILE_PATH = os.path.join(LOG_DIR, "error.log")


class RequestContextFilter(logging.Filter):
    """요청마다 request_id / user_id 를 레코드에 주입한다."""

    def filter(self, record):
        if has_request_context():
            # request_id: app.py before_request 에서 g에 저장한 값
            try:
                from flask import g
                record.request_id = getattr(g, "request_id", "-")
            except Exception:
                record.request_id = "-"

            # user_id: 채팅 엔드포인트는 X-Account-Id 헤더가 없으므로
            #          session 으로 fallback
            account = request.headers.get("X-Account-Id")
            if account:
                record.user_id = account
            else:
                try:
                    from flask import session
                    record.user_id = str(session.get("user_id", "Guest"))
                except Exception:
                    record.user_id = "Guest"
        else:
            record.request_id = "-"
            record.user_id    = "System"
        return True


def kst_converter(seconds):
    kst = timezone(timedelta(hours=9))
    return datetime.fromtimestamp(seconds, kst).timetuple()


# ── 포맷 (module:lineno 포함) ────────────────────────────────────────────────
_FMT = (
    "[%(asctime)s] %(levelname)s "
    "[%(request_id)s] [User:%(user_id)s] "
    "in %(module)s:%(lineno)d: %(message)s"
)
formatter = logging.Formatter(_FMT)
formatter.converter = kst_converter

# ── 로거 ─────────────────────────────────────────────────────────────────────
logger = logging.getLogger("api_logger")
logger.setLevel(logging.DEBUG)
logger.addFilter(RequestContextFilter())

if not logger.handlers:
    # 전체 로그 (INFO 이상)
    file_handler = TimedRotatingFileHandler(
        LOG_FILE_PATH,
        when="midnight",
        interval=1,
        backupCount=Config.LOG_RETENTION_DAYS,
        encoding="utf-8",
        utc=False,
    )
    file_handler.setLevel(logging.INFO)
    file_handler.setFormatter(formatter)

    # 에러 전용 로그 (ERROR 이상만) — 500 디버깅 시 tail -f logs/error.log
    error_handler = TimedRotatingFileHandler(
        ERROR_LOG_FILE_PATH,
        when="midnight",
        interval=1,
        backupCount=Config.LOG_RETENTION_DAYS,
        encoding="utf-8",
        utc=False,
    )
    error_handler.setLevel(logging.ERROR)
    error_handler.setFormatter(formatter)

    # 콘솔
    stream_handler = logging.StreamHandler()
    stream_handler.setLevel(logging.INFO)
    stream_handler.setFormatter(formatter)

    logger.addHandler(file_handler)
    logger.addHandler(error_handler)
    logger.addHandler(stream_handler)
