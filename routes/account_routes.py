from flask import Blueprint, request, jsonify, session
from datetime import datetime, timezone
from models import db, NcpCloudAccount, KtcCloudAccount, User
from ncp_service.verification import is_valid_ncp_credentials
from ktc_service.verification import is_valid_ktc_credentials


account_bp = Blueprint('account', __name__)


def is_logged_in():
    return 'user_id' in session


# 계정 목록 조회
# GET /api/account/list
@account_bp.route('/list', methods=['GET'])
def list_accounts():
    if not is_logged_in():
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    user_id = session['user_id']
    ncp_accounts = NcpCloudAccount.query.filter_by(user_id=user_id).all()   # NCP 계정 조회
    ktc_accounts = KtcCloudAccount.query.filter_by(user_id=user_id).all()   # KTC 계정 조회

    result = []

    for acc in ncp_accounts:
        result.append({
            'id': acc.id,
            'alias': acc.alias,
            'provider': acc.provider,
            'ncp_type': acc.ncp_type,
            'created_at': acc.created_at.isoformat()
        })

    for acc in ktc_accounts:
        result.append({
            'id': acc.id,
            'alias': acc.alias,
            'provider': acc.provider,
            'ktc_zone': acc.ktc_zone,
            'created_at': acc.created_at.isoformat()
        })

    return jsonify({'success': True, 'accounts': result}), 200


# 계정 추가 (분기 처리)
# POST /api/account/add
@account_bp.route('/add', methods=['POST'])
def add_account():
    if not is_logged_in():
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    # 프론트엔드에서 보낸 JSON 데이터 받기
    data = request.get_json()

    # 필드 매핑 (프론트: accessKey -> 백엔드 로직 처리)
    alias = data.get('alias')
    provider = data.get('provider') # NCP or KTC

    try:
        # [CASE 1] NCP 계정 추가
        if provider == 'NCP':
            access_key = data.get('accessKey')
            secret_key = data.get('secretKey')
            ncp_type = data.get('ncpType', 'gov')

            if not access_key or not secret_key:
                return jsonify({'success': False, 'message': 'NCP 인증 키가 누락되었습니다.'}), 400

            new_acc = NcpCloudAccount(
                user_id=session['user_id'],
                alias=alias,
                provider=provider,
                ncp_type=ncp_type
            )
            new_acc.set_keys(access_key, secret_key)
            db.session.add(new_acc)
            db.session.commit()

            return jsonify({'success': True, 'message': 'NCP 계정이 추가되었습니다.', 'id': new_acc.id}), 201

        # [CASE 2] KTC 계정 추가
        elif provider in ['KTC', 'KT Cloud']:
            ktc_user_id = data.get('ktcId')  # 프론트에서 보내는 키 이름
            ktc_password = data.get('ktcPassword')
            ktc_zone = data.get('ktcZone')

            if not ktc_user_id or not ktc_password or not ktc_zone:
                return jsonify({'success': False, 'message': 'KTC 필수 정보가 누락되었습니다.'}), 400

            new_acc = KtcCloudAccount(
                user_id=session['user_id'],
                alias=alias,
                provider=provider,
                ktc_user_id=ktc_user_id,
                ktc_zone=ktc_zone
            )
            new_acc.set_password(ktc_password)
            db.session.add(new_acc)
            db.session.commit()

            return jsonify({'success': True, 'message': 'KT Cloud 계정이 추가되었습니다.', 'id': new_acc.id}), 201

        else:
            return jsonify({'success': False, 'message': '지원하지 않는 프로바이더입니다.'}), 400

    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': f'저장 중 오류 발생: {str(e)}'}), 500

# 계정 선택 (Manage 버튼)
# POST /api/account/select/<id>
@account_bp.route('/select/<int:account_id>', methods=['POST'])
def select_account(account_id):
    if not is_logged_in():
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    data = request.get_json(silent=True) or {}
    provider = data.get('provider', 'NCP')  # 기본값 NCP

    account = None
    if provider == 'NCP':
        account = NcpCloudAccount.query.filter_by(id=account_id, user_id=session['user_id']).first()
    elif provider in ['KTC', 'KT Cloud']:
        account = KtcCloudAccount.query.filter_by(id=account_id, user_id=session['user_id']).first()

    if not account:
        return jsonify({'success': False, 'message': '계정을 찾을 수 없습니다.'}), 404

    current_active_id = session.get('active_account_id')
    if current_active_id != account.id:
        session.pop('ktc_token', None)
        session.pop('ktc_token_expires_at', None)

    is_valid = False
    try:
        if provider == 'NCP':
            # DB에서 암호화된 키를 복호화하여 가져옴
            access_key, secret_key = account.get_keys()
            ncp_type = getattr(account, 'ncp_type', 'gov')

            is_valid = is_valid_ncp_credentials(access_key, secret_key, ncp_type)

        elif provider in ['KTC', 'KT Cloud']:
            # DB에서 암호화된 비밀번호 복호화
            password = account.get_password()
            user_id = account.ktc_user_id
            zone = account.ktc_zone

            is_valid = is_valid_ktc_credentials(user_id, password, zone)

    except Exception as e:
        # 복호화 실패 등 예기치 않은 오류
        return jsonify({'success': False, 'message': f'인증 정보 확인 중 오류가 발생했습니다: {str(e)}'}), 500

    if not is_valid:
        # 인증에 실패했으므로 세션에 등록하지 않고 에러 반환
        return jsonify({
            'success': False,
            'message': '계정 인증에 실패했습니다. 키 또는 비밀번호가 만료되었거나 변경되었을 수 있습니다.'
        }), 401

    # 세션 저장 (ID/Provider 저장)
    session['active_account_id'] = account.id
    session['active_provider'] = provider if provider != 'KT Cloud' else 'KTC'

    return jsonify({
        'success': True,
        'message': f"'{account.alias}' ({provider}) 계정이 선택되었습니다."
    }), 200


# 현재 활성 계정 확인
# GET /api/account/active
@account_bp.route('/active', methods=['GET'])
def get_active_account():
    if 'active_account_id' not in session:
        return jsonify({'active': False}), 200

    acc_id = session['active_account_id']
    provider = session.get('active_provider', 'NCP')

    account = None
    if provider == 'NCP':
        account = NcpCloudAccount.query.get(acc_id)
    elif provider in ['KTC', 'KT Cloud']:
        account = KtcCloudAccount.query.get(acc_id)

    if not account:
        return jsonify({'active': False}), 200

    resp_data = {
        'id': account.id,
        'alias': account.alias,
        'provider': provider
    }

    if provider == 'NCP':
        resp_data['ncp_type'] = getattr(account, 'ncp_type', 'gov')
    else:
        resp_data['ktc_zone'] = getattr(account, 'ktc_zone', 'gd1')

    return jsonify({
        'active': True,
        'account': resp_data
    }), 200

# 계정 수정 (계정명 변경)
# PATCH /api/account/update/<id>
@account_bp.route('/update/<int:account_id>', methods=['PATCH'])
def update_account(account_id):
    if not is_logged_in():
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    data = request.get_json()
    new_alias = data.get('alias')
    provider = data.get('provider', 'NCP')

    if not new_alias:
        return jsonify({'success': False, 'message': '수정할 계정명이 누락되었습니다.'}), 400

    try:
        account = None
        if provider == 'NCP':
            account = NcpCloudAccount.query.filter_by(id=account_id, user_id=session['user_id']).first()
        elif provider in ['KTC', 'KT Cloud']:
            account = KtcCloudAccount.query.filter_by(id=account_id, user_id=session['user_id']).first()

        if not account:
            return jsonify({'success': False, 'message': '계정을 찾을 수 없습니다.'}), 404

        account.alias = new_alias
        db.session.commit()

        return jsonify({'success': True, 'message': '계정명이 성공적으로 수정되었습니다.'}), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': f'수정 중 오류 발생: {str(e)}'}), 500

# 계정 삭제
# DELETE /api/account/delete/<id>
@account_bp.route('/delete/<int:account_id>', methods=['DELETE'])
def delete_account(account_id):
    if not is_logged_in():
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    provider = request.args.get('provider', 'NCP')

    try:
        account = None
        if provider == 'NCP':
            account = NcpCloudAccount.query.filter_by(id=account_id, user_id=session['user_id']).first()
        elif provider in ['KTC', 'KT Cloud']:
            account = KtcCloudAccount.query.filter_by(id=account_id, user_id=session['user_id']).first()

        if not account:
            return jsonify({'success': False, 'message': '계정을 찾을 수 없습니다.'}), 404

        # 현재 활성화된 계정을 삭제하는 경우, 세션 정리
        if session.get('active_account_id') == account.id and session.get('active_provider') == provider:
            session.pop('active_account_id', None)
            session.pop('active_provider', None)

        # DB 삭제
        db.session.delete(account)
        db.session.commit()

        return jsonify({'success': True, 'message': '계정이 삭제되었습니다.'}), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': f'삭제 중 오류 발생: {str(e)}'}), 500

# 자격 증명 검증 (Check)
# POST /api/account/check
# ---------------------------------------------------------
@account_bp.route('/check', methods=['POST'])
def check_credentials():
    data = request.get_json(silent=True) or {}
    provider = data.get('provider', 'NCP')

    # [NCP]
    if provider == 'NCP':
        access_key = data.get('access_key')
        secret_key = data.get('secret_key')
        ncp_type = data.get('ncp_type', 'gov')

        # 필수 값 검증
        if not access_key or not secret_key:
            return jsonify({
                'ok': False,
                'error': 'Access Key와 Secret Key를 모두 입력해주세요.',
                'error_code': 'MISSING_CREDENTIAL'
            }), 400

        is_valid = is_valid_ncp_credentials(access_key, secret_key, ncp_type)

        if not is_valid:
            return jsonify({
                'ok': False,
                'error': '인증 실패: 키 정보가 올바르지 않거나 API 호출 권한이 없습니다.',
                'error_code': 'INVALID_CREDENTIAL'
            }), 401

    # [KTC]
    elif provider in ['KTC', 'KT Cloud']:
        user_id = data.get('ktc_id')
        password = data.get('ktc_password')
        ktc_zone = data.get('ktc_zone', 'gd1')

        if not user_id or not password:
            return jsonify({
                'ok': False,
                'error': 'ID와 PASSWORD를 모두 입력해주세요.',
                'error_code': 'MISSING_CREDENTIAL'
            }), 400

        is_valid = is_valid_ktc_credentials(user_id, password, ktc_zone)

        if not is_valid:
            return jsonify({
                'ok': False,
                'error': '인증 실패: 계정 정보가 올바르지 않거나 Zone 정보가 틀렸습니다.',
                'error_code': 'INVALID_CREDENTIAL'
            }), 401

    return jsonify({
        'ok': True,
        'message': '인증되었습니다.',
        'request_id': f"cred-{int(datetime.now(timezone.utc).timestamp())}"
    }), 200