import re
import uuid
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify, session, current_app
from werkzeug.security import generate_password_hash, check_password_hash
from models import db, User, NcpCloudAccount

auth_bp = Blueprint('auth', __name__)

_EMAIL_RE = re.compile(r'^[^@]+@[^@]+\.[^@]+$')

_LOGIN_STATUS_MESSAGES = {
    'pending':   ("관리자 승인 대기 중입니다.", "PENDING_APPROVAL"),
    'rejected':  ("가입이 거부되었습니다. 관리자에게 문의하세요.", "ACCOUNT_REJECTED"),
    'suspended': ("계정이 정지되었습니다. 관리자에게 문의하세요.", "ACCOUNT_SUSPENDED"),
}


def validate_password(password):
    if len(password) < 8:
        return False
    if not re.search(r"[!@#$%^&*(),.?\":{}|<>]", password):
        return False
    return True


@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}

    username = data.get('username', '').strip()
    password = data.get('password', '')
    password_confirm = data.get('password_confirm', '')
    display_name = data.get('display_name', '').strip()
    email = data.get('email', '').strip().lower()
    affiliation = data.get('affiliation', '').strip()

    if not all([username, password, password_confirm, display_name, email]):
        return jsonify({"success": False, "message": "모든 필드를 입력해주세요."}), 400

    if not _EMAIL_RE.match(email):
        return jsonify({"success": False, "message": "이메일 형식이 올바르지 않습니다."}), 400

    if password != password_confirm:
        return jsonify({"success": False, "message": "비밀번호가 일치하지 않습니다."}), 400

    if not validate_password(password):
        return jsonify({"success": False, "message": "비밀번호는 최소 8자 이상이며 특수문자가 포함되어야 합니다."}), 400

    if User.query.filter_by(username=username).first():
        return jsonify({"success": False, "message": "이미 존재하는 사용자명입니다."}), 409

    if User.query.filter(User.email == email).first():
        return jsonify({"success": False, "message": "이미 사용 중인 이메일입니다."}), 409

    try:
        new_user = User(
            username=username,
            name=display_name,
            email=email,
            affiliation=affiliation or None,
            password_hash=generate_password_hash(password),
            status='pending',
            role='user',
        )
        db.session.add(new_user)
        db.session.commit()

        return jsonify({
            "success": True,
            "message": "가입 요청이 접수되었습니다. 관리자 승인 후 로그인할 수 있습니다.",
        }), 201

    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "message": f"서버 오류가 발생했습니다: {str(e)}"}), 500


@auth_bp.route('/token', methods=['POST'])
def login():
    data = request.get_json() or {}

    username = data.get('username', '').strip()
    password = data.get('password', '')

    if not username or not password:
        return jsonify({"success": False, "message": "아이디와 비밀번호를 입력해주세요."}), 400

    user = User.query.filter_by(username=username).first()

    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"success": False, "message": "아이디 또는 비밀번호가 올바르지 않습니다."}), 401

    user_status = user.status or 'active'
    if user_status in _LOGIN_STATUS_MESSAGES:
        msg, code = _LOGIN_STATUS_MESSAGES[user_status]
        return jsonify({"success": False, "message": msg, "code": code}), 403

    session.clear()
    session['user_id'] = user.id
    session.permanent = True

    lifetime = current_app.config.get('PERMANENT_SESSION_LIFETIME')
    expires_at = datetime.now(timezone.utc) + lifetime

    accounts = NcpCloudAccount.query.filter_by(user_id=user.id).all()
    account_names = [acc.alias for acc in accounts]

    dummy_token = str(uuid.uuid4())

    return jsonify({
        "success": True,
        "token": dummy_token,
        "expires_at": expires_at.isoformat(),
        "display_name": user.name,
        "accounts": account_names,
        "role": user.role,
        "user": {
            "username": user.username,
            "displayName": user.name,
        }
    }), 200


@auth_bp.route('/profile', methods=['GET'])
def get_profile():
    if not session.get('user_id'):
        return jsonify({"success": False, "message": "로그인이 필요합니다."}), 401

    user = User.query.get(session['user_id'])
    if not user:
        return jsonify({"success": False, "message": "사용자를 찾을 수 없습니다."}), 404

    return jsonify({
        "success": True,
        "user": {
            "username":    user.username,
            "name":        user.name,
            "email":       user.email or "",
            "affiliation": user.affiliation or "",
        },
    }), 200


@auth_bp.route('/profile', methods=['PATCH'])
def update_profile():
    if not session.get('user_id'):
        return jsonify({"success": False, "message": "로그인이 필요합니다."}), 401

    user = User.query.get(session['user_id'])
    if not user:
        return jsonify({"success": False, "message": "사용자를 찾을 수 없습니다."}), 404

    data = request.get_json() or {}
    name        = data.get('name',  '').strip()
    email       = data.get('email', '').strip().lower()
    affiliation = data.get('affiliation', None)

    if not name and not email and affiliation is None:
        return jsonify({"success": False, "message": "변경할 항목을 입력해주세요."}), 400

    if name:
        if len(name) > 50:
            return jsonify({"success": False, "message": "이름은 50자 이하여야 합니다."}), 400
        user.name = name

    if email:
        if not _EMAIL_RE.match(email):
            return jsonify({"success": False, "message": "이메일 형식이 올바르지 않습니다."}), 400
        duplicate = User.query.filter(User.email == email, User.id != user.id).first()
        if duplicate:
            return jsonify({"success": False, "message": "이미 사용 중인 이메일입니다."}), 409
        user.email = email

    if affiliation is not None:
        user.affiliation = affiliation.strip() or None

    db.session.commit()
    return jsonify({
        "success": True,
        "message": "프로필이 수정되었습니다.",
        "user": {"name": user.name, "email": user.email or "", "affiliation": user.affiliation or ""},
    }), 200


@auth_bp.route('/change-password', methods=['POST'])
def change_password():
    if not session.get('user_id'):
        return jsonify({"success": False, "message": "로그인이 필요합니다."}), 401

    user = User.query.get(session['user_id'])
    if not user:
        return jsonify({"success": False, "message": "사용자를 찾을 수 없습니다."}), 404

    data = request.get_json() or {}
    current_pw  = data.get('current_password', '')
    new_pw      = data.get('new_password', '')
    new_pw_conf = data.get('new_password_confirm', '')

    if not all([current_pw, new_pw, new_pw_conf]):
        return jsonify({"success": False, "message": "모든 필드를 입력해주세요."}), 400

    if not check_password_hash(user.password_hash, current_pw):
        return jsonify({"success": False, "message": "현재 비밀번호가 올바르지 않습니다."}), 400

    if new_pw != new_pw_conf:
        return jsonify({"success": False, "message": "새 비밀번호가 일치하지 않습니다."}), 400

    if not validate_password(new_pw):
        return jsonify({"success": False, "message": "비밀번호는 최소 8자 이상이며 특수문자가 포함되어야 합니다."}), 400

    user.password_hash = generate_password_hash(new_pw)
    db.session.commit()
    return jsonify({"success": True, "message": "비밀번호가 변경되었습니다."}), 200


@auth_bp.route('/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({"success": True, "message": "로그아웃 되었습니다."}), 200
