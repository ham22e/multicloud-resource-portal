import boto3
from botocore.exceptions import BotoCoreError, NoCredentialsError
from common.urls import object_gov, object_pub
from ncp_service.auth_info import BaseAuthInfo
from common.logger import logger

# ---------------------------------------------------------
# [Internal] Endpoint URL 결정
# ---------------------------------------------------------
def _get_object_storage_url(ncp_type="gov"):
    return object_gov if ncp_type == "gov" else object_pub

# ---------------------------------------------------------
# 1. 버킷 목록 조회
# ---------------------------------------------------------
def list_buckets(auth_info: BaseAuthInfo):
    """
    Object Storage의 버킷 목록 조회
    """
    try:
        ncp_type = getattr(auth_info, 'ncp_type', 'gov')
        endpoint_url = _get_object_storage_url(ncp_type)

        s3_client = boto3.client(
            's3',
            endpoint_url=endpoint_url,
            aws_access_key_id=auth_info.access_key,
            aws_secret_access_key=auth_info.secret_key
        )

        response = s3_client.list_buckets()

        # 버킷 이름 리스트 반환
        buckets = [bucket['Name'] for bucket in response.get('Buckets', [])]
        logger.info(f"[버킷 목록 조회 성공]: {len(buckets)}개")
        return buckets

    except (BotoCoreError, NoCredentialsError) as e:
        logger.error(f"[버킷 목록 조회 실패]: {e}")
        return None


# ---------------------------------------------------------
# 2. 버킷 생성
# ---------------------------------------------------------
def create_bucket(auth_info: BaseAuthInfo, bucket_name, ncp_type="gov"):
    """
    Object Storage 버킷 생성
    Returns: (성공여부 Bool, 에러메시지 String)
    """
    try:
        endpoint_url = _get_object_storage_url(ncp_type)

        s3_client = boto3.client(
            's3',
            endpoint_url=endpoint_url,
            aws_access_key_id=auth_info.access_key,
            aws_secret_access_key=auth_info.secret_key
        )

        s3_client.create_bucket(Bucket=bucket_name)

        logger.info(f"버킷 생성 성공: {bucket_name}")
        return True, None

    except (BotoCoreError, NoCredentialsError) as e:
        error_msg = str(e)
        logger.error(f"버킷 생성 실패('{bucket_name}'): {error_msg}")
        return False, error_msg
    except Exception as e:
        logger.error(f"버킷 생성 중 알 수 없는 오류: {e}")
        return False, str(e)