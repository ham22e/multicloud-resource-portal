import os
import re
import time
import glob
from datetime import datetime
from flask import current_app
from config import Config
from common.logger import logger

_SAFE_FILENAME_RE = re.compile(r'^[a-zA-Z0-9_.-]+$')


def get_user_dir(user_id, sub_folder):
    """사용자별 동적 폴더 경로 반환 및 생성"""
    base_dir = current_app.config["BASE_UPLOAD_DIR"]
    target_dir = os.path.join(base_dir, user_id, sub_folder)
    os.makedirs(target_dir, exist_ok=True)
    return target_dir


def save_export(user_id: int, filename: str, data: bytes) -> str:
    """files/{user_id}/exports/{filename} 에 저장하고 절대 경로를 반환한다."""
    export_dir = get_user_dir(str(user_id), "exports")
    file_path = os.path.join(export_dir, filename)
    with open(file_path, "wb") as f:
        f.write(data)
    return file_path


def list_exports(user_id: int) -> list:
    """
    files/{user_id}/exports/ 의 xlsx 파일 목록을 created_at 내림차순으로 반환한다.
    [{ filename, type, size, created_at }, ...]
    """
    export_dir = _get_export_dir_path(user_id)
    if not export_dir or not os.path.isdir(export_dir):
        return []

    result = []
    for fname in os.listdir(export_dir):
        if not fname.endswith(".xlsx"):
            continue
        fpath = os.path.join(export_dir, fname)
        stat  = os.stat(fpath)
        if fname.startswith("ncp_"):
            ftype = "ncp"
        elif fname.startswith("acg_"):
            ftype = "acg"
        else:
            ftype = "other"
        result.append({
            "filename":   fname,
            "type":       ftype,
            "size":       stat.st_size,
            "created_at": datetime.utcfromtimestamp(stat.st_mtime).isoformat(),
        })

    result.sort(key=lambda x: x["created_at"], reverse=True)
    return result


def get_export_path(user_id: int, filename: str):
    """
    보안 검증 후 파일 절대 경로를 반환한다.
    파일명 정규식 실패 / 경로 탈출 / 파일 없음이면 None 반환.
    """
    if not _SAFE_FILENAME_RE.match(filename):
        return None

    export_dir = _get_export_dir_path(user_id)
    if not export_dir:
        return None

    expected_root = os.path.realpath(export_dir)
    candidate     = os.path.realpath(os.path.join(export_dir, filename))

    if not candidate.startswith(expected_root + os.sep):
        return None
    if not os.path.isfile(candidate):
        return None

    return candidate


def _get_export_dir_path(user_id: int):
    """exports 디렉토리 경로만 반환 (디렉토리 생성 안 함). Flask context 없으면 None."""
    try:
        base_dir = current_app.config["BASE_UPLOAD_DIR"]
        return os.path.join(base_dir, str(user_id), "exports")
    except RuntimeError:
        return None


def cleanup_old_files(base_upload_dir):
    """FILE_RETENTION_DAYS 이상 지난 모든 파일 정리"""
    try:
        retention_days = Config.FILE_RETENTION_DAYS
        now = time.time()
        cutoff = now - (retention_days * 86400)  # 86400초 = 1일

        for root, dirs, files in os.walk(base_upload_dir):
            for file in files:
                file_path = os.path.join(root, file)
                if os.path.isfile(file_path):
                    file_mtime = os.stat(file_path).st_mtime
                    if file_mtime < cutoff:
                        os.remove(file_path)
                        logger.info(f"[File] 오래된 파일 삭제 완료: {file_path}")
    except Exception as e:
        logger.error(f"[Error] 파일 정리 중 오류 발생: {e}")
