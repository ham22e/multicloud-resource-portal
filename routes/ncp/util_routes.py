# Naver Cloud Platform - Excel 처리

import urllib.parse
from flask import Blueprint, jsonify, request, send_from_directory
from excel_reader import *
from common.file_manager import get_user_dir
import os

ncp_util_bp = Blueprint('ncp_util', __name__)


def _get_current_user_id():
    """현재 API를 호출한 사용자의 ID를 추출"""
    return request.headers.get('X-Account-Id', 'default_user')


# -------------------- Excel 처리 --------------------
# Resource 엑셀 파일 업로드
@ncp_util_bp.route("/upload_excel", methods=["POST"])
def upload_excel():
    if "files" not in request.files:
        return jsonify({"error": "파일을 찾을 수 없습니다."}), 400

    files = request.files.getlist("files")
    saved_files = []

    user_id = _get_current_user_id()
    target_dir = get_user_dir(user_id, "ncp_data")

    for file in files:
        if file.filename == "":
            continue

        filepath = os.path.join(target_dir, file.filename)
        file.save(filepath)
        saved_files.append(file.filename)

    if not saved_files:
        return jsonify({"error": "업로드할 파일이 없습니다."}), 400

    return jsonify({"message": f"{len(saved_files)}개 파일 업로드 성공"}), 200


# Resource 엑셀 목록 반환
@ncp_util_bp.route("/get_excel_list", methods=["GET"])
def get_excel_list():
    user_id = _get_current_user_id()
    target_dir = get_user_dir(user_id, "ncp_data")

    files = sorted(
        (f for f in os.listdir(target_dir) if f.endswith(".xlsx")),
        key=lambda f: os.path.getmtime(os.path.join(target_dir, f)),
        reverse=True,
    )
    return jsonify({"files": files})


# Resource 엑셀 파일의 시트 목록 반환
@ncp_util_bp.route("/get_excel_sheets", methods=["POST"])
def get_excel_sheets():
    data = request.json
    filename = data.get("filename")

    if not filename:
        return jsonify({"error": "Missing filename"}), 400

    result = get_excel_sheet(filename)
    return jsonify(result)


# 선택한 엑셀 파일에서 특정 시트 데이터 반환
@ncp_util_bp.route("/get_sheet_data", methods=["POST"])
def get_sheet_data_route():
    data = request.json
    filename = data.get("filename")
    sheet_name = data.get("sheet_name")

    if not filename or not sheet_name:
        return jsonify({"error": "파일 또는 시트 이름이 없습니다."}), 400

    result = get_sheet_data(filename, sheet_name)
    return jsonify(result)


# ACG 엑셀 파일 업로드
@ncp_util_bp.route("/upload_acg_excel", methods=["POST"])
def upload_acg_excel():
    if "files" not in request.files:
        return jsonify({"error": "파일을 찾을 수 없습니다."}), 400

    files = request.files.getlist("files")
    saved_files = []

    user_id = _get_current_user_id()
    target_dir = get_user_dir(user_id, "acg_data")

    for file in files:
        if file.filename == "":
            continue

        filepath = os.path.join(target_dir, file.filename)
        file.save(filepath)
        saved_files.append(file.filename)

    if not saved_files:
        return jsonify({"error": "업로드할 파일이 없습니다."}), 400

    return jsonify({"message": f"ACG - {len(saved_files)}개 파일 업로드 성공"}), 200


# ACG 엑셀 목록 반환
@ncp_util_bp.route("/get_acg_excel_list", methods=["GET"])
def get_acg_excel_list():
    user_id = _get_current_user_id()
    target_dir = get_user_dir(user_id, "acg_data")

    files = sorted(
        (f for f in os.listdir(target_dir) if f.endswith(".xlsx")),
        key=lambda f: os.path.getmtime(os.path.join(target_dir, f)),
        reverse=True,
    )
    return jsonify({"files": files})


# ACG 엑셀 파일의 시트 목록 반환
@ncp_util_bp.route("/get_acg_excel_sheets", methods=["POST"])
def get_acg_excel_sheets():
    data = request.json
    filename = data.get("filename")

    if not filename:
        return jsonify({"error": "Missing filename"}), 400

    result = get_acg_excel_sheet(filename)
    return jsonify(result)


# 특정 ACG 엑셀 파일에서 특정 시트 데이터 반환
@ncp_util_bp.route("/get_acg_sheet_data", methods=["POST"])
def get_acg_sheet_route():
    data = request.json
    filename = data.get("filename")
    sheet_name = data.get("sheet_name")

    if not filename or not sheet_name:
        return jsonify({"error": "파일 또는 시트 이름이 없습니다."}), 400

    result = get_acg_sheet_data(filename, sheet_name)
    return jsonify(result)


@ncp_util_bp.route('/list-sample-files')
def list_sample_files():
    directory = 'example'
    try:
        files = [
            f for f in os.listdir(directory)
            if f.endswith('.xlsx') or f.endswith('.xls')
        ]
        return jsonify({'files': files})
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@ncp_util_bp.route('/download/sample/<filename>')
def download_sample(filename):
    if '..' in filename or filename.startswith('/'):
        return jsonify({'error': '잘못된 파일 이름입니다.'}), 400

    directory = 'example'
    file_path = os.path.join(directory, filename)

    if os.path.exists(file_path):
        encoded_filename = urllib.parse.quote(filename.encode('utf-8'))
        response = send_from_directory(directory, filename, as_attachment=True)
        response.headers["Content-Disposition"] = f"attachment; filename*=UTF-8''{encoded_filename}"

        return response

    return jsonify({'error': '파일을 찾을 수 없습니다.'}), 404