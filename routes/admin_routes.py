from datetime import datetime
from flask import Blueprint, request, jsonify, session
from models import db, User, NcpCloudAccount

admin_bp = Blueprint('admin', __name__)


def _require_admin():
    if not session.get('user_id'):
        return jsonify({"success": False, "message": "로그인이 필요합니다."}), 401
    user = User.query.get(session['user_id'])
    if not user or user.role not in ('admin', 'superadmin'):
        return jsonify({"success": False, "message": "관리자 권한이 필요합니다."}), 403
    if (user.status or 'active') != 'active':
        return jsonify({"success": False, "message": "계정이 비활성 상태입니다."}), 403
    return None


def _require_superadmin():
    if not session.get('user_id'):
        return jsonify({"success": False, "message": "로그인이 필요합니다."}), 401
    user = User.query.get(session['user_id'])
    if not user or user.role != 'superadmin':
        return jsonify({"success": False, "message": "최고 관리자 권한이 필요합니다."}), 403
    return None


def _user_to_dict(u: User) -> dict:
    return {
        "id": u.id,
        "username": u.username,
        "name": u.name,
        "email": u.email or "",
        "affiliation": u.affiliation or "",
        "status": u.status or 'active',
        "role": u.role or 'user',
        "created_at": u.created_at.isoformat() if u.created_at else None,
        "approved_at": u.approved_at.isoformat() if u.approved_at else None,
    }


@admin_bp.route('/users', methods=['GET'])
def list_users():
    err = _require_admin()
    if err:
        return err

    status_filter = request.args.get('status')
    query = User.query.order_by(User.created_at.asc())
    if status_filter:
        query = query.filter(User.status == status_filter)

    users = query.all()
    return jsonify({"success": True, "users": [_user_to_dict(u) for u in users]}), 200


@admin_bp.route('/users/pending', methods=['GET'])
def list_pending():
    err = _require_admin()
    if err:
        return err

    users = User.query.filter_by(status='pending').order_by(User.created_at.asc()).all()
    return jsonify({"success": True, "users": [_user_to_dict(u) for u in users]}), 200


@admin_bp.route('/users/<int:user_id>/approve', methods=['POST'])
def approve_user(user_id):
    err = _require_admin()
    if err:
        return err

    user = User.query.get_or_404(user_id)
    if user.status != 'pending':
        return jsonify({"success": False, "message": "승인 대기 상태가 아닙니다."}), 400

    user.status = 'active'
    user.approved_by = session['user_id']
    user.approved_at = datetime.utcnow()
    db.session.commit()
    return jsonify({"success": True, "message": f"'{user.username}' 계정을 승인했습니다."}), 200


@admin_bp.route('/users/<int:user_id>/reject', methods=['POST'])
def reject_user(user_id):
    err = _require_admin()
    if err:
        return err

    user = User.query.get_or_404(user_id)
    if user.status not in ('pending', 'active'):
        return jsonify({"success": False, "message": "해당 상태에서는 거부할 수 없습니다."}), 400

    user.status = 'rejected'
    db.session.commit()
    return jsonify({"success": True, "message": f"'{user.username}' 계정을 거부했습니다."}), 200


@admin_bp.route('/users/<int:user_id>/suspend', methods=['POST'])
def suspend_user(user_id):
    err = _require_admin()
    if err:
        return err

    user = User.query.get_or_404(user_id)
    if user.role == 'superadmin':
        return jsonify({"success": False, "message": "슈퍼 관리자 계정은 정지할 수 없습니다."}), 400
    if user.status != 'active':
        return jsonify({"success": False, "message": "활성 상태의 계정만 정지할 수 있습니다."}), 400

    user.status = 'suspended'
    db.session.commit()
    return jsonify({"success": True, "message": f"'{user.username}' 계정을 정지했습니다."}), 200


@admin_bp.route('/users/<int:user_id>/activate', methods=['POST'])
def activate_user(user_id):
    err = _require_admin()
    if err:
        return err

    user = User.query.get_or_404(user_id)
    if user.status != 'suspended':
        return jsonify({"success": False, "message": "정지 상태의 계정만 해제할 수 있습니다."}), 400

    user.status = 'active'
    db.session.commit()
    return jsonify({"success": True, "message": f"'{user.username}' 계정의 정지를 해제했습니다."}), 200


@admin_bp.route('/users/<int:user_id>', methods=['PATCH'])
def update_user(user_id):
    err = _require_admin()
    if err:
        return err

    user = User.query.get_or_404(user_id)
    if user.role == 'superadmin':
        return jsonify({"success": False, "message": "슈퍼 관리자 계정은 수정할 수 없습니다."}), 400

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
        from routes.auth_routes import _EMAIL_RE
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
        "message": f"'{user.username}' 정보가 수정되었습니다.",
        "user": _user_to_dict(user),
    }), 200


@admin_bp.route('/users/<int:user_id>/grant-admin', methods=['POST'])
def grant_admin(user_id):
    err = _require_superadmin()
    if err:
        return err

    if user_id == session['user_id']:
        return jsonify({"success": False, "message": "자기 자신의 역할은 변경할 수 없습니다."}), 400

    user = User.query.get_or_404(user_id)
    if user.role == 'superadmin':
        return jsonify({"success": False, "message": "슈퍼 관리자 계정은 변경할 수 없습니다."}), 400
    if (user.status or 'active') != 'active':
        return jsonify({"success": False, "message": "활성 계정에만 관리자 권한을 부여할 수 있습니다."}), 400

    user.role = 'admin'
    db.session.commit()
    return jsonify({"success": True, "message": f"'{user.username}'에게 관리자 권한을 부여했습니다."}), 200


@admin_bp.route('/users/<int:user_id>/revoke-admin', methods=['POST'])
def revoke_admin(user_id):
    err = _require_superadmin()
    if err:
        return err

    if user_id == session['user_id']:
        return jsonify({"success": False, "message": "자기 자신의 역할은 변경할 수 없습니다."}), 400

    user = User.query.get_or_404(user_id)
    if user.role == 'superadmin':
        return jsonify({"success": False, "message": "슈퍼 관리자 계정은 변경할 수 없습니다."}), 400

    user.role = 'user'
    db.session.commit()
    return jsonify({"success": True, "message": f"'{user.username}'의 관리자 권한을 회수했습니다."}), 200


@admin_bp.route('/users/<int:user_id>/password', methods=['POST'])
def change_password(user_id):
    err = _require_admin()
    if err:
        return err

    user = User.query.get_or_404(user_id)
    if user.role == 'superadmin':
        return jsonify({"success": False, "message": "슈퍼 관리자 계정의 비밀번호는 변경할 수 없습니다."}), 403

    data = request.get_json() or {}
    password = (data.get('password') or '').strip()

    if not password:
        return jsonify({"success": False, "message": "비밀번호를 입력해주세요."}), 400

    from routes.auth_routes import validate_password
    if not validate_password(password):
        return jsonify({"success": False, "message": "비밀번호는 8자 이상이며 특수문자를 포함해야 합니다."}), 400

    from werkzeug.security import generate_password_hash
    user.password_hash = generate_password_hash(password)
    db.session.commit()
    return jsonify({"success": True, "message": f"'{user.username}' 비밀번호가 변경되었습니다."}), 200


# ── NCP 서버 스펙 갱신 ────────────────────────────────────────────────────────

@admin_bp.route('/refresh-server-spec', methods=['POST'])
def refresh_server_spec():
    """
    NCP getServerSpecList API를 호출하여 server_spec_data.json을 갱신한다.
    요청자의 첫 번째 NCP 계정을 사용한다.
    """
    err = _require_superadmin()
    if err:
        return err

    user_id = session['user_id']
    account = NcpCloudAccount.query.filter_by(user_id=user_id).first()
    if not account:
        return jsonify({"success": False, "message": "NCP 계정이 등록되지 않았습니다. NCP 계정을 먼저 등록해주세요."}), 400

    from ncp_service.auth_info import BaseAuthInfo
    from ncp_service.server import fetch_and_save_server_spec, get_allowed_specs
    ak, sk = account.get_keys()
    auth_info = BaseAuthInfo(ak, sk, ncp_type=account.ncp_type)

    try:
        fetch_and_save_server_spec(auth_info)
        specs = get_allowed_specs()
        return jsonify({
            "success": True,
            "message": f"서버 스펙 목록이 갱신되었습니다. ({len(specs)}개 조합)",
            "spec_count": len(specs),
        }), 200
    except Exception as e:
        return jsonify({"success": False, "message": f"갱신 실패: {str(e)}"}), 500


@admin_bp.route('/server-spec-status', methods=['GET'])
def get_server_spec_status():
    """server_spec_data.json 파일 상태와 스펙 수를 반환한다."""
    err = _require_superadmin()
    if err:
        return err

    import os
    from ncp_service.server import SPEC_DATA_FILE, get_allowed_specs
    exists = os.path.exists(SPEC_DATA_FILE)
    if exists:
        mtime = os.path.getmtime(SPEC_DATA_FILE)
        updated_at = datetime.utcfromtimestamp(mtime).isoformat() + "Z"
        spec_count = len(get_allowed_specs())
    else:
        updated_at = None
        spec_count = 0

    return jsonify({
        "success": True,
        "exists": exists,
        "spec_count": spec_count,
        "updated_at": updated_at,
    }), 200
