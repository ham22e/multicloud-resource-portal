from flask import Blueprint, request, jsonify
from excel_reader import *
from routes.ktc.guards import check_auth
from ktc_service.auth_info import get_ktc_auth_info
from ktc_service.ktc_util import get_image_map
from common.file_manager import get_user_dir
import os

ktc_util_bp = Blueprint('ktc_util', __name__)


def _get_current_user_id():
    """현재 API를 호출한 사용자의 ID를 추출"""
    return request.headers.get('X-Account-Id', 'default_user')


@ktc_util_bp.route("/image-map")
def image_map():
    if err := check_auth(): return err
    auth_info = get_ktc_auth_info()

    image_mapping = get_image_map(auth_info)

    return image_mapping


# -------------------- Excel 처리 --------------------
# Resource 엑셀 파일 업로드
@ktc_util_bp.route("/upload_ktc_excel", methods=["POST"])
def upload_excel():
    if "files" not in request.files:
        return jsonify({"error": "파일을 찾을 수 없습니다."}), 400

    files = request.files.getlist("files")
    saved_files = []

    # 사용자별 KTC 격리 폴더 확보
    user_id = _get_current_user_id()
    target_dir = get_user_dir(user_id, "ktc_data")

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
@ktc_util_bp.route("/get_ktc_excel_list", methods=["GET"])
def get_excel_list():
    user_id = _get_current_user_id()
    target_dir = get_user_dir(user_id, "ktc_data")

    files = [f for f in os.listdir(target_dir) if f.endswith(".xlsx")]
    return jsonify({"files": files})


# 선택한 Resource 엑셀 파일의 시트 목록 반환
@ktc_util_bp.route("/get_ktc_excel_sheets", methods=["POST"])
def get_excel_sheets():
    data = request.json
    filename = data.get("filename")

    if not filename:
        return jsonify({"error": "Missing filename"}), 400

    result = get_ktc_data_excel_sheets(filename)
    return jsonify(result)


# 선택한 엑셀 파일에서 특정 시트 데이터 반환
@ktc_util_bp.route("/get_ktc_sheet_data", methods=["POST"])
def get_sheet_data_route():
    data = request.json
    filename = data.get("filename")
    sheet_name = data.get("sheet_name")

    if not filename or not sheet_name:
        return jsonify({"error": "파일 또는 시트 이름이 없습니다."}), 400

    result = get_ktc_sheet_data(filename, sheet_name)
    return jsonify(result)