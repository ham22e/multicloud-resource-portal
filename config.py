import os
from datetime import timedelta


class Config:
    # 보안 키 (세션 서명용)
    SECRET_KEY = os.environ.get('SECRET_KEY', 'secret-key')

    # MySQL 연결 설정 (Docker 환경 기준)
    # 형식: mysql+pymysql://<user>:<password>@<host>:<port>/<db_name>
    SQLALCHEMY_DATABASE_URI = os.environ.get('DATABASE_URL', 'mysql+pymysql://user:password@host:3306/db_name')
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # API Key 암호화/복호화 키
    ENCRYPTION_KEY = os.environ.get('ENCRYPTION_KEY', 'encryption-key')

    # 세션 설정
    PERMANENT_SESSION_LIFETIME = timedelta(minutes=60)
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = 'Lax'

    LOG_RETENTION_DAYS = int(os.environ.get('LOG_RETENTION_DAYS', 7))
    FILE_RETENTION_DAYS = int(os.environ.get('FILE_RETENTION_DAYS', 7))