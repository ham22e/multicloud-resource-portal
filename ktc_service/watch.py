from datetime import datetime
import zoneinfo
from typing import Any, Dict, List, Optional, Tuple
from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, Border, Side

from ktc_service.api_manager import KtcAPIManager
from ktc_service.auth_info import KtcAuthInfo
from common.logger import logger

# Watch API 설정
WATCH_METRIC_PATH = "/watch/v3/metrics"

# 메트릭 이름
CPU_METRIC_NAME = "CPUUtilization"
MEM_METRIC_NAME = "MemoryUsage"

# Watch 쿼리 파라미터
WATCH_STATISTIC = "Maximum"
WATCH_PERIOD = "5min"
WATCH_TERM = "1440min" # 최근 24시간 고정


# 유틸 함수
def _ts_sec_to_kst_str(ts_sec: Optional[int]) -> Optional[str]:
    """
    epoch seconds -> 'YYYY-MM-DD HH:mm' (KST) 문자열 변환
    """
    if ts_sec is None:
        return None
    try:
        kst = zoneinfo.ZoneInfo("Asia/Seoul")
        dt = datetime.fromtimestamp(ts_sec, tz=kst)
        return dt.strftime("%Y-%m-%d %H:%M")
    except Exception:
        return None


def _max_from_watch_response(resp_json: Dict[str, Any]) -> Tuple[Optional[float], Optional[int]]:
    data = resp_json.get("data") or {}
    results = data.get("result") or []

    max_val: Optional[float] = None
    max_ts: Optional[int] = None

    for series in results:
        values = series.get("values") or []
        for pair in values:
            if not isinstance(pair, (list, tuple)) or len(pair) < 2:
                continue

            ts = pair[0]
            val = pair[1]

            try:
                ts_int = int(ts)
                v = float(val)
            except Exception:
                continue

            if max_val is None or v > max_val:
                max_val = v
                max_ts = ts_int

    return max_val, max_ts


def _get_vm_list_for_watch(auth_info: KtcAuthInfo) -> List[Dict[str, str]]:
    """
    VM 목록을 조회한다.
    """
    api = KtcAPIManager(auth_info)

    try:
        resp = api.send_request("GET", "/server/servers/detail")
    except Exception as e:
        logger.error(f"VM 목록 조회 실패: {e}")
        raise Exception(f"Watch 연동을 위한 VM 목록 조회 실패: {e}")

    servers = resp.get("servers") or []

    vm_list: List[Dict[str, str]] = []
    for s in servers:
        vm_id = s.get("id")
        name = s.get("name") or vm_id
        zone = s.get("OS-EXT-AZ:availability_zone") or "-"

        if not vm_id:
            continue

        vm_list.append({
            "id": str(vm_id),
            "name": str(name),
            "zoneName": str(zone),
        })

    return vm_list


def _call_watch_metric_max(
    auth_info: KtcAuthInfo,
    *,
    vm_id: str,
    metric_name: str,
) -> Tuple[Optional[float], Optional[str]]:
    """
    단일 VM(vm_id) + 단일 metric_name(CPU/MEM)에 대해 최근 24시간 최댓값 반환
    """
    api = KtcAPIManager(auth_info)

    query = (
        f"{WATCH_METRIC_PATH}"
        f"?namespace=ucloudserver"
        f"&metricName={metric_name}"
        f"&statisticType={WATCH_STATISTIC}"
        f"&period={WATCH_PERIOD}"
        f"&term={WATCH_TERM}"
        f"&dimension.name=id"
        f"&dimension.value={vm_id}"
    )

    try:
        resp_json = api.send_request("GET", query)
    except Exception as e:
        logger.warning(f"KT Watch metrics API 호출 실패 (VM: {vm_id}, Metric: {metric_name}): {e}")
        return None, None

    try:
        max_val, max_ts = _max_from_watch_response(resp_json)
    except Exception as e:
        logger.warning(f"Watch 응답 파싱 실패 (VM: {vm_id}): {e}")
        return None, None

    if max_val is None:
        return None, None

    time_str = _ts_sec_to_kst_str(max_ts)
    return max_val, time_str


# Watch 메트릭 조회
def get_watch_metric(auth_info: KtcAuthInfo, server_name_filter: Optional[str] = None) -> Dict[str, Any]:
    """
    VM 목록을 조회하고, 각 VM에 대한 CPU/Memory 최댓값을 합쳐서 반환합니다.
    """
    try:
        vm_list = _get_vm_list_for_watch(auth_info)

        # 서버명 필터 (부분 일치, 대소문자 무시)
        if server_name_filter:
            lf = server_name_filter.lower()
            vm_list = [
                vm for vm in vm_list
                if lf in (vm.get("name") or "").lower()
            ]

        if not vm_list:
            return {"items": []}

        items: List[Dict[str, Any]] = []

        for vm in vm_list:
            vm_id = vm["id"]
            vm_name = vm["name"]
            zone = vm.get("zoneName") or "-"

            # CPU
            cpu_max, cpu_time = _call_watch_metric_max(auth_info, vm_id=vm_id, metric_name=CPU_METRIC_NAME)
            # Memory
            mem_max, mem_time = _call_watch_metric_max(auth_info, vm_id=vm_id, metric_name=MEM_METRIC_NAME)

            cpu_val = round(float(cpu_max), 1) if cpu_max is not None else 0.0
            mem_val = round(float(mem_max), 1) if mem_max is not None else 0.0

            items.append({
                "vmId": vm_id,
                "vmName": vm_name,
                "zoneName": zone,
                "cpuMax": cpu_val,
                "cpuMaxTime": cpu_time,
                "memoryMax": mem_val,
                "memoryMaxTime": mem_time,
            })

        # Zone, VM 이름 기준 정렬
        items.sort(key=lambda x: (x.get("zoneName") or "", x.get("vmName") or ""))

        return {"items": items}

    except Exception as e:
        raise Exception(f"{str(e)}")


def export_watch_metric_excel(items: List[Dict[str, Any]], date_str: str) -> Tuple[BytesIO, str]:
    if not isinstance(items, list):
        items = []

    # 워크북/시트 생성
    wb = Workbook()
    ws = wb.active
    ws.title = "KT Watch Metrics"

    # 스타일
    center_align = Alignment(horizontal="center", vertical="center", wrap_text=True)
    font_10 = Font(name="Malgun Gothic", size=10)
    thin_border = Border(
        left=Side(border_style="thin", color="000000"),
        right=Side(border_style="thin", color="000000"),
        top=Side(border_style="thin", color="000000"),
        bottom=Side(border_style="thin", color="000000"),
    )

    # 헤더
    headers = ["Zone", "서버명", "CPU Max(%)", "Memory Max(%)"]
    ws.append(headers)

    def _fmt_percent(val: Any) -> str:
        try:
            n = float(val)
        except Exception:
            return "-"
        if n == 0:
            return "-"
        return f"{n:.1f}"

    # 본문
    for item in items:
        row = [
            item.get("zoneName") or "-",
            item.get("vmName") or "-",
            _fmt_percent(item.get("cpuMax")),
            _fmt_percent(item.get("memoryMax")),
        ]
        ws.append(row)

    # 컬럼 너비
    ws.column_dimensions["A"].width = 18
    ws.column_dimensions["B"].width = 30
    ws.column_dimensions["C"].width = 15
    ws.column_dimensions["D"].width = 15

    # 전체 셀 스타일 적용
    for row in ws.iter_rows(min_row=1, max_row=ws.max_row, min_col=1, max_col=4):
        for cell in row:
            cell.font = font_10
            cell.alignment = center_align
            cell.border = thin_border

    # 파일 저장
    output = BytesIO()
    wb.save(output)
    output.seek(0)

    filename = f"ktc_watch_{date_str}.xlsx"

    return output, filename