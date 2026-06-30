from flask_sqlalchemy import SQLAlchemy
from cryptography.fernet import Fernet
from flask import current_app
from datetime import datetime

db = SQLAlchemy()


class User(db.Model):
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(50), unique=True, nullable=False)
    name = db.Column(db.String(50), nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    email = db.Column(db.String(255), unique=True, nullable=True)
    status = db.Column(db.String(20), nullable=False, default='pending')
    # status: 'pending' | 'active' | 'rejected' | 'suspended'

    role = db.Column(db.String(20), nullable=False, default='user')
    # role: 'user' | 'admin' | 'superadmin'

    approved_by = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    approved_at = db.Column(db.DateTime, nullable=True)
    affiliation = db.Column(db.String(100), nullable=True)

    # 관계 설정 (NCP, KTC 각각)
    ncp_accounts = db.relationship('NcpCloudAccount', backref='owner', lazy=True)
    ktc_accounts = db.relationship('KtcCloudAccount', backref='owner', lazy=True)


# NCP용 계정 테이블 (이름 변경: CloudAccount -> NcpCloudAccount)
class NcpCloudAccount(db.Model):
    __tablename__ = 'ncp_cloud_accounts'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)

    alias = db.Column(db.String(100), nullable=False)
    provider = db.Column(db.String(20), default='NCP')
    ncp_type = db.Column(db.String(10), default='gov')  # gov / pub

    access_key_enc = db.Column(db.String(500), nullable=False)
    secret_key_enc = db.Column(db.String(500), nullable=False)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def set_keys(self, access_key, secret_key):
        cipher = Fernet(current_app.config['ENCRYPTION_KEY'])
        self.access_key_enc = cipher.encrypt(access_key.encode()).decode()
        self.secret_key_enc = cipher.encrypt(secret_key.encode()).decode()

    def get_keys(self):
        cipher = Fernet(current_app.config['ENCRYPTION_KEY'])
        ak = cipher.decrypt(self.access_key_enc.encode()).decode()
        sk = cipher.decrypt(self.secret_key_enc.encode()).decode()
        return ak, sk


# KT Cloud용 계정 테이블
class KtcCloudAccount(db.Model):
    __tablename__ = 'ktc_cloud_accounts'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)

    alias = db.Column(db.String(100), nullable=False)
    provider = db.Column(db.String(20), default='KTC')

    # KTC는 Zone에 따라 API Endpoint가 달라지므로 Zone 정보 필수
    ktc_zone = db.Column(db.String(20), default='d1')  # d1, d2, gov 등

    # KTC Credentials (ID / Password 방식)
    ktc_user_id = db.Column(db.String(100), nullable=False)
    ktc_password_enc = db.Column(db.String(500), nullable=False)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def set_password(self, password):
        cipher = Fernet(current_app.config['ENCRYPTION_KEY'])
        self.ktc_password_enc = cipher.encrypt(password.encode()).decode()

    def get_password(self):
        cipher = Fernet(current_app.config['ENCRYPTION_KEY'])
        return cipher.decrypt(self.ktc_password_enc.encode()).decode()
