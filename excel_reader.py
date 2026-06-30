import os
import re
import pandas as pd
import numpy as np
from flask import request

from common.file_manager import get_user_dir

# --------------------------------------------------------------------------
# 1. 설정 및 상수 정의 (폴더 경로)
# --------------------------------------------------------------------------
UPLOAD_FOLDER_NAMES = {
    "NCP": "ncp_data",
    "ACG": "acg_data",
    "KTC": "ktc_data"
}

# --------------------------------------------------------------------------
# 2. 시트별 컬럼 매핑 설정 (Configuration)
#    - mapping: 엑셀 헤더 -> 코드 변수명
#    - required: 필수 컬럼 집합 (검증용)
# --------------------------------------------------------------------------
SHEET_CONFIGS = {
    # [NCP] Resources
    "vpc": {
        "mapping": {"리전": "regionCode", "VPC 이름": "vpcName", "IP 주소 범위": "ipv4CidrBlock"},
    },
    "nacl": {
        "mapping": {"리전": "regionCode", "VPC": "vpcNo", "Network ACL 이름": "networkAclName"},
    },
    "subnet": {
        "mapping": {
            "리전": "regionCode", "Zone": "zoneCode", "VPC": "vpcNo", "Subnet 이름": "subnetName",
            "IP 주소 범위": "subnet", "Network ACL": "networkAclNo", "타입": "subnetTypeCode", "용도": "usageTypeCode"
        },
    },
    "natgw": {
        "mapping": {
            "리전": "regionCode", "Zone": "zoneCode", "VPC": "vpcNo", "Subnet": "subnetNo",
            "NAT Gateway 이름": "natGatewayName", "공인 IP": "publicIpInstanceNo"
        },
    },
    "acg": {  # NCP Resource 탭의 ACG
        "mapping": {"리전": "regionCode", "VPC": "vpcNo", "ACG 이름": "accessControlGroupName"},
    },
    "server": {
        "mapping": {
            "리전": "regionCode", "VPC": "vpcNo", "Subnet": "subnetNo",
            "ACG(1)": "networkInterface_1_accessControlGroupNoList_1",
            "ACG(2)": "networkInterface_1_accessControlGroupNoList_2",
            "서버명": "serverName", "OS": "os", "vCPU": "vCPU", "Memory": "memory",
            "OS 디스크 크기": "blockStorageMappingList_1_blockStorageSize",
            "사설 IP": "networkInterface_1_ip", "공인 IP": "associateWithPublicIp",
            "인증키": "loginKeyName", "Init Script": "initScriptName",
            "추가 Subnet": "networkInterface_2_subnetNo", "추가 사설 IP": "networkInterface_2_ip"
        },
    },
    "block storage": {
        "mapping": {
            "리전": "regionCode", "Zone": "zoneCode", "스토리지 이름": "blockStorageName",
            "스토리지 종류": "blockStorageVolumeTypeCode", "크기": "blockStorageSize", "연결 서버": "serverName"
        },
    },
    "nas": {
        "mapping": {
            "리전": "regionCode", "Zone": "zoneCode", "NAS 볼륨 이름": "volumeName",
            "볼륨 용량 설정": "volumeSize", "프로토콜 설정": "volumeAllotmentProtocolTypeCode",
            "볼륨 암호화": "isEncryptedVolume", "볼륨 반납 보호": "isReturnProtection"
        },
    },
    "targetgroup": {
        "mapping": {
            "리전": "regionCode", "VPC": "vpcNo", "Target Group 이름": "targetGroupName",
            "Target 유형": "targetTypeCode", "타겟 그룹 프로토콜": "targetGroupProtocolTypeCode",
            "타겟 그룹 포트": "targetGroupPort", "헬스 체크 프로토콜": "healthCheckProtocolTypeCode",
            "헬스 체크 포트": "healthCheckPort", "HTTP Method 유형": "healthCheckHttpMethodTypeCode"
        },
    },
    "lb": {
        "mapping": {
            "리전": "regionCode", "VPC": "vpcNo", "Subnet": "loadBalancerSubnetList_1_subnetNo",
            "유형": "loadBalancerTypeCode", "이름": "loadBalancerName",
            "네트워크": "loadBalancerNetworkTypeCode", "부하 처리 성능": "throughputTypeCode",
            "LB 리스너 프로토콜": "protocolTypeCode", "LB 리스너 포트": "port",
            "타겟 그룹": "targetGroupNo", "HTTP/2 사용 여부": "useHttp2",
            "SSL 인증서": "sslCertificateNo", "TLS 버전": "tlsMinVersionTypeCode"
        },
    },
    "cdb(mysql)": {
        "mapping": {
            "리전": "regionCode", "VPC": "vpcNo", "Subnet": "subnetNo",
            "DB 서버 이름": "cloudMysqlServerNamePrefix", "DB 서비스 이름": "cloudMysqlServiceName",
            "DB 엔진 버전": "engineVersionCode", "CPU": "cpu", "Memory": "memory",
            "데이터 스토리지 타입": "dataStorageTypeCode", "고가용성": "isHa",
            "Private Sub 도메인": "isPrivateSubDomain", "Sub 도메인명": "privateSubDomainPrefix",
            "USER_ID": "cloudMysqlUserName", "USER 암호": "cloudMysqlUserPassword",
            "접근 제어": "hostIp", "DB 접속 포트": "cloudMysqlPort",
            "기본 DB 명": "cloudMysqlDatabaseName", "백업 설정": "isBackup",
            "백업 보관 기간": "backupFileRetentionPeriod", "자동 백업": "isAutomaticBackup", "백업 시간": "backupTime"
        }
    },
    "cdb(postgresql)": {
        "mapping": {
            "리전": "regionCode", "VPC": "vpcNo", "Subnet": "subnetNo",
            "DB 서버 이름": "cloudPostgresqlServerNamePrefix", "DB 서비스 이름": "cloudPostgresqlServiceName",
            "DB 엔진 버전": "engineVersionCode", "CPU": "cpu", "Memory": "memory",
            "데이터 스토리지 타입": "dataStorageTypeCode", "고가용성": "isHa",
            "USER_ID": "cloudPostgresqlUserName", "USER 암호": "cloudPostgresqlUserPassword",
            "접근 제어": "clientCidr", "DB 접속 포트": "cloudPostgresqlPort",
            "기본 DB 명": "cloudPostgresqlDatabaseName", "백업 설정": "isBackup",
            "백업 보관 기간": "backupFileRetentionPeriod", "자동 백업": "isAutomaticBackup", "백업 시간": "backupTime"
        }
    },
    "cdb(redis)": {
        "mapping": {
            "리전": "regionCode", "VPC": "vpcNo", "Subnet": "subnetNo", "Cache 모드": "cloudCacheModeCode",
            "Cache 서버 이름": "cloudCacheServerNamePrefix", "Cache 서비스 이름": "cloudCacheServiceName",
            "Cache DBMS": "cloudCacheDbmsCode", "Cache 엔진 버전": "engineVersionCode", "Memory": "memory", "고가용성": "isHa",
            "Config Group": "configGroupNo", "USER ID": "cloudCacheUserName", "USER PW": "cloudCacheUserPassword",
            "Cache 접속 포트": "cloudCachePort", "백업 설정": "isBackup",
            "백업 보관 기간": "backupFileRetentionPeriod", "자동 백업": "isAutomaticBackup", "백업 시간": "backupTime"
        }
    },
    "nks": {
        "mapping": {
            "리전": "regionCode", "Zone": "zoneCode", "VPC": "vpcNo", "Subnet": "subnetNo",
            "네트워크 타입": "publicNetwork", "클러스터 이름": "clusterName",
            "하이퍼바이저": "hypervisorCode", "Kubernetes 버전": "k8sVersion",
            "LB Public 서브넷": "lbPublicSubnetNo", "LB Private 서브넷": "lbPrivateSubnetNo",
            "Audit Log": "log_audit", "노드풀 이름": "nodepool_name",
            "서버 이미지": "nodepool_softwareCode", "CPU": "nodepool_cpu", "Memory": "nodepool_memory",
            "노드 수": "nodepool_nodeCount", "Storage Size(GB)": "nodepool_storageSize", "인증키": "loginKeyName"
        }
    },

    # [ACG] Inbound / Outbound
    "acg_rule": {  # inbound, outbound 공통
        "mapping": {
            "리전": "regionCode", "VPC": "vpcNo", "ACG 명": "accessControlGroupNo",
            "프로토콜": "protocolTypeCode", "접근 소스": "sourceData",
            "허용 포트": "portRange", "메모": "acgRuleDescription"
        }
    },

    # [KTC] Resources
    "tier": {
        "mapping": {
            "이름": "name", "CIDR": "cidr",
            "VM 시작 IP": "startip", "VM 끝 IP": "endip",
            "LB 시작 IP": "lbstartip", "LB 끝 IP": "lbendip",
            "베어메탈/기타 시작 IP": "bmstartip", "베어메탈/기타 끝 IP": "bmendip",
            "iSCSI 시작 IP": "iscsistartip", "iSCSI 끝 IP": "iscsiendip", "Gateway IP": "gateway"
        }
    },
    "vm": {
        "mapping": {
            "Tier": "tier", "서버명": "name", "OS": "os",
            "vCPU": "vcpu", "Memory": "memory", "OS 디스크 타입": "os_type",
            "OS 디스크 크기": "os_size", "사설 IP": "private_ip", "SSH Keypair": "key_name"
        }
    },
    "disk": {
        "mapping": {
            "디스크 명": "volume_name", "디스크 타입": "volume_type",
            "디스크 크기": "volume_size", "연결 서버": "server_name", "마운트 위치": "device"
        }
    },
    "loadbalancer_ktc": {
        "mapping": {
            "Tier": "tier", "LB 명": "name",
            "서비스 IP": "serviceip", "서비스 Port": "serviceport", "서비스 Type": "servicetype",
            "서비스 Option": "loadbalanceroption", "Health Check": "healthchecktype",
            "Health Check URL": "healthcheckurl", "Cipher Group": "ciphergroupname",
            "tlsv1": "tlsv1", "tlsv11": "tlsv11", "tlsv12": "tlsv12",
            "연결 서버": "connected_servers", "연결 Port": "connected_ports", "연결 Type": "connect_types"
        }
    }
}


# --------------------------------------------------------------------------
# 3. 내부 헬퍼 함수 (공통 로직)
# --------------------------------------------------------------------------
def _get_current_user_id():
    """사용자 ID 추출"""
    if request:
        return request.headers.get('X-Account-Id', 'default_user')
    return 'default_user'


def _get_file_path(folder_key, filename):
    """사용자 식별자를 기반으로 동적 폴더 경로를 반환"""
    sub_folder = UPLOAD_FOLDER_NAMES.get(folder_key)
    if not sub_folder:
        return None

    user_id = _get_current_user_id()
    target_dir = get_user_dir(user_id, sub_folder)
    return os.path.join(target_dir, filename)


def _load_excel_sheets(folder_key, filename):
    """엑셀 파일을 로드하고 시트 목록을 반환"""
    filepath = _get_file_path(folder_key, filename)
    if not filepath or not os.path.exists(filepath):
        return {"error": "파일을 찾을 수 없거나 접근 권한이 없습니다."}
    try:
        xls = pd.ExcelFile(filepath)
        return {"sheets": xls.sheet_names}
    except Exception as e:
        return {"error": str(e)}

def _get_excel_column_name(n):
    """0-based index를 엑셀 컬럼 이름(A, B, ..., AA)으로 변환"""
    name = ""
    while n >= 0:
        name = chr(n % 26 + 65) + name
        n = n // 26 - 1
    return name

def _clean_dataframe(df):
    """컬럼명과 문자열 데이터의 공백 제거, NaN 및 '-' 처리"""
    # 컬럼명 공백 제거
    df.columns = df.columns.str.strip()

    # 데이터 공백 제거 (String 타입만)
    df = df.apply(lambda x: x.str.strip() if x.dtype == "object" else x)

    # 데이터 정제 (NaN -> None, "-" -> None)
    # 1. NaN 처리
    df = df.replace({np.nan: None})

    # 2. "-" 문자열 -> None 변환
    def replace_dash(val):
        if val is None:
            return None
        # 데이터 타입에 상관없이 문자열로 변환하여 비교
        if str(val).strip() == "-":
            return None
        return val

    # applymap은 DataFrame 전체 요소에 함수 적용
    df = df.map(replace_dash)

    return df


def _process_standard_sheet(filepath, sheet_name, config_key, dtype=None):
    """표준화된 엑셀 시트 처리 로직"""
    if not filepath or not os.path.exists(filepath):
        return {"error": "파일을 찾을 수 없거나 권한이 없습니다."}

    try:
        xls = pd.ExcelFile(filepath)

        # 시트 이름 확인
        sheet_map = {name.lower(): name for name in xls.sheet_names}
        actual_sheet_name = sheet_map.get(sheet_name.lower())

        if not actual_sheet_name:
            return {"error": f"Sheet '{sheet_name}' 를 찾을 수 없습니다.", "available_sheets": xls.sheet_names}

        # 데이터 읽기
        df = pd.read_excel(filepath, sheet_name=actual_sheet_name, dtype=dtype)

        # 기본 정제
        df = _clean_dataframe(df)

        # 설정 가져오기
        config = SHEET_CONFIGS.get(config_key)
        if not config:
            return {"error": f"설정되지 않은 시트 유형: {sheet_name}"}

        mapping = config["mapping"]

        expected_columns_ordered = list(mapping.keys())

        header_metadata = []
        for index, excel_header in enumerate(expected_columns_ordered):
            header_metadata.append({
                "column": _get_excel_column_name(index),  # A, B, C ...
                "label": excel_header,  # 리전, VPC 이름 ...
                "key": mapping[excel_header]  # regionCode, vpcName ...
            })

        # 1. 필수 컬럼 검증
        current_columns = set(df.columns)
        missing_columns = [col for col in expected_columns_ordered if col not in current_columns]

        if missing_columns:
            return {
                "error": f"필수 컬럼이 누락되었습니다: {', '.join(missing_columns)}",
                "expected": expected_columns_ordered,
                "found": list(df.columns),
            }

        # 2. 순서 재배치 (A열, B열... 순서 맞추기)
        df = df[expected_columns_ordered]

        # 3. 컬럼 이름 변환
        df = df.rename(columns=mapping)

        # 4. Dict 변환
        records = df.to_dict(orient="records")

        # 5. NaN -> None 처리
        for record in records:
            for key, value in record.items():
                if isinstance(value, float) and np.isnan(value):
                    record[key] = None

        # 후처리
        records = _post_process_data(config_key, records)

        # data와 함께 headers 반환
        return {
            "headers": header_metadata,
            "data": records
        }

    except Exception as e:
        return {"error": f"데이터 처리 중 오류: {str(e)}"}


def _post_process_data(config_key, records):
    """시트별 특수한 데이터 가공 로직"""
    for record in records:
        # [Common] None 처리 확인 (이미 _clean_dataframe에서 처리했지만 안전장치)
        # 필요한 경우 추가 로직 작성

        if config_key == "natgw":
            if record.get("publicIpInstanceNo") == "O":
                record["publicIpInstanceNo"] = None

        elif config_key == "acg_rule":
            protocol = str(record.get("protocolTypeCode", "")).upper()
            if protocol == "ICMP":
                record["portRange"] = "-"

        elif config_key == "lb":
            protocol = str(record.get("protocolTypeCode", "")).upper()
            # HTTP/2
            if protocol != "HTTPS":
                record["useHttp2"] = "-"
            # SSL/TLS
            if protocol not in ["HTTPS", "TLS"]:
                record["sslCertificateNo"] = "-"
                record["tlsMinVersionTypeCode"] = "-"

        elif config_key in ["cdb(mysql)", "cdb(postgresql)", "cdb(redis)"]:
            if str(record.get("isAutomaticBackup", "")).upper() == "O":
                record["backupTime"] = "-"

        elif config_key == "nas":
            for k in ["isEncryptedVolume", "isReturnProtection"]:
                if record.get(k): record[k] = str(record[k]).lower()

        elif config_key == "loadbalancer_ktc":  # KTC LB
            format_multivalue_fields(record, ["connected_servers", "connected_ports", "connect_types"])

    return records


def format_multivalue_fields(record, fields):
    """KTC LB 등에서 쉼표/줄바꿈으로 구분된 값을 HTML 태그로 변환"""
    for field in fields:
        if field in record:
            value = record[field]
            if value is None: continue

            if isinstance(value, (int, float)):
                value = str(value)
            if isinstance(value, str):
                parts = [part.strip() for part in re.split(r'[,|\n\r]+', value) if part.strip()]
                record[field] = "<br>".join(parts)


# --------------------------------------------------------------------------
# 4. 외부 노출 함수 (Public API)
# --------------------------------------------------------------------------

# [NCP] 엑셀 시트 목록 반환
def get_excel_sheet(filename):
    return _load_excel_sheets("NCP", filename)


# [ACG] 엑셀 시트 목록 반환
def get_acg_excel_sheet(filename):
    return _load_excel_sheets("ACG", filename)


# [KTC] 엑셀 시트 목록 반환
def get_ktc_data_excel_sheets(filename):
    return _load_excel_sheets("KTC", filename)


# [NCP] 데이터 가져오기
def get_sheet_data(filename, sheet_name):
    filepath = _get_file_path("NCP", filename)
    sheet_lower = sheet_name.lower()

    # Config Key 매핑 (시트이름 -> Config Key)
    # 대부분 시트이름(lower)과 Config Key가 같지만, 예외가 있을 수 있음
    config_key = sheet_lower

    # NCP의 시트 처리
    return _process_standard_sheet(filepath, sheet_name, config_key)


# [ACG] 데이터 가져오기
def get_acg_sheet_data(filename, sheet_name):
    filepath = _get_file_path("ACG", filename)
    sheet_lower = sheet_name.lower()

    # Inbound/Outbound 시트 모두 같은 Config 사용
    if sheet_lower in ["inbound", "outbound"]:
        # ACG Rule 읽을 때는 portRange 등을 문자열로 읽어야 함 ("-" 등의 값 때문)
        return _process_standard_sheet(filepath, sheet_name, "acg_rule", dtype=str)

    return {"error": "지원되지 않는 시트 유형"}


# [KTC] 데이터 가져오기
def get_ktc_sheet_data(filename, sheet_name):
    filepath = _get_file_path("KTC", filename)
    sheet_lower = sheet_name.lower()

    config_key = sheet_lower
    if sheet_lower == "loadbalancer":
        config_key = "loadbalancer_ktc"  # NCP LB와 구분하기 위해 키 변경
        # 연결 Port는 숫자가 섞여있어도 문자열로 읽어야 함
        return _process_standard_sheet(filepath, sheet_name, config_key, dtype={"연결 Port": str})

    return _process_standard_sheet(filepath, sheet_name, config_key)