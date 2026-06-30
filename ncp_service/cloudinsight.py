from datetime import datetime, timedelta, timezone
import zoneinfo
from typing import Dict, Any, List, Tuple, Optional
from io import BytesIO
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, Border, Side

from ncp_service.auth_info import BaseAuthInfo
from ncp_service.api_manager import APIManager
from ncp_service.parallel import run_parallel
from ncp_service.cloudinsight_resources import (
    get_vm_map, get_mysql_map, get_pg_map, get_redis_map
)
from common.logger import logger

# =========================
# Cloud Insight 경로
# =========================
CI_QUERY_MULTIPLE_PATH = "/cw_fea/real/cw/api/data/query/multiple"

# =========================
# (★환경 맞춤) 제품군별 prodKey / 차원키 / 메트릭명
# =========================
PRODKEY_VM          = "567435234753253376"
PRODKEY_MYSQL       = "577579580831961088"
PRODKEY_POSTGRES    = "697075916651761664"
PRODKEY_REDIS       = "612992771061583872"

# dimensions 키
DIM_KEY_VM          = "instanceNo"
DIM_KEY_MYSQL       = "instanceNo"
DIM_KEY_POSTGRES    = "instanceNo"
DIM_KEY_REDIS       = "instanceNo"

# interval
INTERVAL_DEFAULT_MAX = "Min5"
INTERVAL_DEFAULT_AVG = "Min5"

# 메트릭명
VM_METRIC_CPU_MAX = "avg_cpu_used_rto"  # MAX
VM_METRIC_CPU_AVG = "avg_cpu_used_rto"  # AVG
VM_METRIC_MEM = "mem_usert"

MYSQL_METRIC_CPU = "cpu_total"
MYSQL_METRIC_MEM = "mem_pct"
PG_METRIC_CPU = "cpu_total"
PG_METRIC_MEM = "mem_used"
REDIS_METRIC_CPU = "cpu_user"
REDIS_METRIC_MEM = "mem_pct"

CPU_METRICS = {VM_METRIC_CPU_MAX, MYSQL_METRIC_CPU, PG_METRIC_CPU, REDIS_METRIC_CPU}
MEM_METRICS = {VM_METRIC_MEM, MYSQL_METRIC_MEM, PG_METRIC_MEM, REDIS_METRIC_MEM}

# =========================
# 파일시스템 메트릭 (VM 전용)
# =========================
FS_PRODKEY_VM = PRODKEY_VM
FS_DIM_INSTANCE = "instanceNo"
FS_DIM_MOUNT = "mnt_nm"
FS_METRIC_FS_USED_PCT = "fs_usert"


def _kst_date_timerange(date_str: str,
                        time_range: Optional[Dict[str, str]] = None) -> Tuple[int, int]:
    """KST Date -> UTC Timestamp(ms)"""
    kst = zoneinfo.ZoneInfo("Asia/Seoul")
    base = datetime.strptime(date_str, "%Y-%m-%d")

    if not time_range or not time_range.get("start") or not time_range.get("end"):
        s_kst = datetime.combine(base, datetime.min.time()).replace(tzinfo=kst)
        e_kst = s_kst + timedelta(days=1)
    else:
        h1, m1 = map(int, time_range["start"].split(":"))
        h2, m2 = map(int, time_range["end"].split(":"))
        s_kst = datetime(base.year, base.month, base.day, h1, m1, tzinfo=kst)
        e_kst = datetime(base.year, base.month, base.day, h2, m2, tzinfo=kst)
        if e_kst <= s_kst:
            e_kst += timedelta(days=1)

    s_utc_ms = int(s_kst.astimezone(timezone.utc).timestamp() * 1000)
    e_utc_ms = int(e_kst.astimezone(timezone.utc).timestamp() * 1000)
    return s_utc_ms, e_utc_ms


def _ts_ms_to_kst_str(ts_ms: Optional[int]) -> Optional[str]:
    if ts_ms is None: return None
    try:
        kst = zoneinfo.ZoneInfo("Asia/Seoul")
        dt = datetime.fromtimestamp(ts_ms / 1000.0, tz=timezone.utc).astimezone(kst)
        return dt.strftime("%Y-%m-%d %H:%M")
    except Exception:
        return None


def _ci_post(auth_info: BaseAuthInfo, request_body: Dict[str, Any]):
    api = APIManager(auth_info)

    return api.send_request("POST", CI_QUERY_MULTIPLE_PATH, request_body)


def _metric_info(metric: str, dim_key: str, instance_no: str, prod_key: str, aggregation: str,
                 interval: str) -> Dict[str, Any]:
    return {
        "aggregation": aggregation,
        "dimensions": {dim_key: instance_no},
        "interval": interval,
        "metric": metric,
        "prodKey": prod_key,
    }


def _max_from_dps(dps: List[List[Any]]) -> Optional[float]:
    m = None
    for pair in dps or []:
        if not isinstance(pair, (list, tuple)) or len(pair) < 2: continue
        try:
            v = float(pair[1])
        except Exception:
            continue
        if m is None or v > m: m = v
    return m


def _avg_from_dps(dps: List[List[Any]]) -> Optional[float]:
    total = 0.0
    cnt = 0
    for pair in dps or []:
        if not isinstance(pair, (list, tuple)) or len(pair) < 2: continue
        try:
            v = float(pair[1])
        except Exception:
            continue
        total += v
        cnt += 1
    if cnt == 0: return None
    return total / cnt


def _parse_series_list(series_list: List[Dict[str, Any]],
                       mode: str) -> Tuple[Optional[float], Optional[float],
Optional[int], Optional[int]]:
    cpu_val = mem_val = None
    cpu_ts = mem_ts = None

    for series in series_list or []:
        metric = series.get("metric")
        dps = series.get("dps") or []

        if mode == "MAX":
            best_v = None
            best_ts = None
            for pair in dps:
                if not isinstance(pair, (list, tuple)) or len(pair) < 2: continue
                try:
                    ts = int(pair[0])
                    v = float(pair[1])
                except Exception:
                    continue
                if best_v is None or v > best_v:
                    best_v = v
                    best_ts = ts
            val, ts = best_v, best_ts
        else:
            val = _avg_from_dps(dps)
            ts = None

        if metric in CPU_METRICS and val is not None:
            if mode == "MAX":
                if cpu_val is None or val > cpu_val:
                    cpu_val = val
                    cpu_ts = ts
            else:
                cpu_val = val
        if metric in MEM_METRICS and val is not None:
            if mode == "MAX":
                if mem_val is None or val > mem_val:
                    mem_val = val
                    mem_ts = ts
            else:
                mem_val = val

    return cpu_val, mem_val, cpu_ts, mem_ts


def _query_instance_stats(
        auth_info: BaseAuthInfo,
        time_start_ms: int,
        time_end_ms: int,
        *,
        instance_no: str,
        dim_key: str,
        prod_key: str,
        cpu_metric: str,
        mem_metric: str,
        aggregation: str,
        interval: str,
        parse_mode: Optional[str] = None,
) -> Tuple[Optional[float], Optional[float], Dict[str, Any]]:
    payload = {
        "metricInfoList": [
            _metric_info(cpu_metric, dim_key, instance_no, prod_key,
                         aggregation=aggregation, interval=interval),
            _metric_info(mem_metric, dim_key, instance_no, prod_key,
                         aggregation=aggregation, interval=interval),
        ],
        "timeStart": time_start_ms,
        "timeEnd": time_end_ms,
    }

    resp = _ci_post(auth_info, payload)

    series_list = []

    if isinstance(resp, list):
        series_list = resp
    elif isinstance(resp, dict):
        if "success" in resp and not resp["success"]:
            return None, None, {"error": resp}
        series_list = resp.get("data") or []

    # 데이터 파싱
    mode = (parse_mode or aggregation).upper()
    cpu_val, mem_val, cpu_ts, mem_ts = _parse_series_list(series_list, mode=mode)

    meta = {"cpu_ts": cpu_ts, "mem_ts": mem_ts}
    return cpu_val, mem_val, meta


def _get_mounts_for_server(server_name: str) -> List[str]:
    name = (server_name or "").lower()
    if "mg-ms" in name: return ["C:\\"]
    if any(key in name for key in
           ("sso-ms", "eods-msql", "eods-ms")):
        return ["C:\\", "D:\\"]
    if any(key in name for key in ("col", "man")): return ["/", "/data1"]
    if "data" in name: return ["/", "/data1", "/data2"]
    if any(key in name for key in
           ("ptl", "dss", "elem", "kafka", "lcm", "lrs", "bas", "dbenc", "dbsafe", "ngs", "secuve", "ddi", "sso")):
        return ["/", "/data"]
    if "apm" in name: return ["/", "/data", "/whatap"]
    if "mon" in name: return ["/", "/data", "/var/lib/mysql"]
    if "alyac" in name: return ["/"]
    return ["/"]


def _query_fs_usage(
        auth_info: BaseAuthInfo,
        time_start_ms: int,
        time_end_ms: int,
        *,
        instance_no: str,
        mounts: List[str],
        prod_key: str = FS_PRODKEY_VM,
) -> List[Dict[str, Any]]:
    if not mounts: return []

    metric_info_list: List[Dict[str, Any]] = []
    for mnt in mounts:
        metric_info_list.append({
            "aggregation": "MAX",
            "dimensions": {FS_DIM_INSTANCE: instance_no, FS_DIM_MOUNT: mnt},
            "interval": INTERVAL_DEFAULT_MAX,
            "metric": FS_METRIC_FS_USED_PCT,
            "prodKey": prod_key,
        })

    payload = {
        "metricInfoList": metric_info_list,
        "timeStart": time_start_ms,
        "timeEnd": time_end_ms,
    }

    resp = _ci_post(auth_info, payload)

    series_list = []
    if isinstance(resp, list):
        series_list = resp
    elif isinstance(resp, dict):
        if "success" in resp and not resp["success"]:
            return []
        series_list = resp.get("data") or []

    results: List[Dict[str, Any]] = []

    for series in series_list:
        dps = series.get("dps") or []
        dims = series.get("dimensions") or {}
        mnt_nm = dims.get(FS_DIM_MOUNT)

        val = _max_from_dps(dps)
        if val is None: continue

        results.append({"mount": mnt_nm, "usagePct": val})

    return results


def get_cloudinsight_daily_max(auth_info: BaseAuthInfo, params: dict) -> Dict[str, Any]:
    date_str = params.get("date")
    region_code = params.get("regionCode", "KR")
    vpc_no = params.get("vpcNo")
    time_range = params.get("time")
    kinds_raw = params.get("resourceKinds") or {}
    name_filter = str(params.get("serverName") or "").strip()

    kinds = {
        "vm": bool(kinds_raw.get("vm")),
        "mysql": bool(kinds_raw.get("mysql") or kinds_raw.get("cdb")),
        "postgres": bool(kinds_raw.get("postgres") or kinds_raw.get("cdb")),
        "redis": bool(kinds_raw.get("redis") or kinds_raw.get("cdb")),
    }

    if not date_str:    return {"error": "date(YYYY-MM-DD) is required", "detail": "missing date"}
    if not vpc_no:      return {"error": "vpcNo is required", "detail": "missing vpcNo"}
    if not any(kinds.values()):
        return {"error": "At least one resourceKinds must be true", "detail": "no resource kind selected"}

    time_start_ms, time_end_ms = _kst_date_timerange(date_str, time_range)

    # 인스턴스 수집
    try:
        # VM
        vm_name_map = get_vm_map(auth_info, vpc_no, region_code) if kinds["vm"] else {}
        vm_nos = list(vm_name_map.keys())

        # MySQL
        mysql_name_map = get_mysql_map(auth_info, vpc_no, region_code) if kinds["mysql"] else {}
        mysql_nos = list(mysql_name_map.keys())

        # PostgreSQL
        pg_name_map = get_pg_map(auth_info, vpc_no, region_code) if kinds["postgres"] else {}
        pg_nos = list(pg_name_map.keys())

        # Redis
        redis_name_map = get_redis_map(auth_info, vpc_no, region_code) if kinds["redis"] else {}
        redis_nos = list(redis_name_map.keys())

    except TypeError:  # regionCode 미지원 시 대비
        vm_name_map = get_vm_map(auth_info, vpc_no) if kinds["vm"] else {}
        vm_nos = list(vm_name_map.keys())

        mysql_name_map = get_mysql_map(auth_info, vpc_no) if kinds["mysql"] else {}
        mysql_nos = list(mysql_name_map.keys())

        pg_name_map = get_pg_map(auth_info, vpc_no) if kinds["postgres"] else {}
        pg_nos = list(pg_name_map.keys())

        redis_name_map = get_redis_map(auth_info, vpc_no) if kinds["redis"] else {}
        redis_nos = list(redis_name_map.keys())

    # 이름 필터
    if name_filter:
        lf = name_filter.lower()

        def _filter_by_name(nos, name_map):
            return [no for no in nos if lf in (name_map.get(str(no), "")).lower()]

        vm_nos = _filter_by_name(vm_nos, vm_name_map)
        mysql_nos = _filter_by_name(mysql_nos, mysql_name_map)
        pg_nos = _filter_by_name(pg_nos, pg_name_map)
        redis_nos = _filter_by_name(redis_nos, redis_name_map)

    items: List[Dict[str, Any]] = []

    # auth는 worker별 사본을 받기 위해 명시 인자로 전달한다(병렬화 시 race 방지).
    def pair_stats(auth, resource_type: str, inst: str, name_map: Dict[str, str],
                   dim_key: str, prod_key: str,
                   cpu_metric: str,
                   mem_metric: str,
                   *,
                   query_agg: str = "MAX",
                   interval: str = INTERVAL_DEFAULT_MAX,
                   parse_mode: Optional[str] = None) -> Dict[str, Any]:

        cpu_max_v = mem_max_v = 0.0
        cpu_max_time_str = None
        mem_max_time_str = None

        cmax, mmax, meta_max = _query_instance_stats(
            auth, time_start_ms, time_end_ms,
            instance_no=str(inst),
            dim_key=dim_key, prod_key=prod_key,
            cpu_metric=cpu_metric,
            mem_metric=mem_metric,
            aggregation=query_agg, interval=interval,
            parse_mode=parse_mode,
        )

        cpu_max_v = round(float(cmax), 1) if cmax is not None else 0.0
        mem_max_v = round(float(mmax), 1) if mmax is not None else 0.0

        cpu_max_time_str = _ts_ms_to_kst_str(meta_max.get("cpu_ts")) if meta_max else None
        mem_max_time_str = _ts_ms_to_kst_str(meta_max.get("mem_ts")) if meta_max else None

        return {
            "resourceType": resource_type,
            "serverName": name_map.get(str(inst), str(inst)),
            "instanceNo": str(inst),
            "cpuMax": cpu_max_v,
            "memoryMax": mem_max_v,
            "cpuMaxTimeKst": cpu_max_time_str,
            "memoryMaxTimeKst": mem_max_time_str,
            "diskList": [],
        }

    # 인스턴스별 메트릭 조회(N+1, 가장 무거움)를 병렬 처리한다. 결과는 마지막에
    # 정렬되므로 실행 순서는 무관하다. 무회귀를 위해 hard-fail 의미를 보존한다
    # (기존엔 한 인스턴스 실패 시 전체 실패) — on_error로 예외를 모아 재발생시킨다.
    def _vm_worker(auth, inst):
        item = pair_stats(
            auth, "VM", inst, vm_name_map,
            DIM_KEY_VM, PRODKEY_VM,
            cpu_metric=VM_METRIC_CPU_MAX,
            mem_metric=VM_METRIC_MEM,
            query_agg="MAX", interval=INTERVAL_DEFAULT_MAX, parse_mode="MAX",
        )
        mounts = _get_mounts_for_server(item["serverName"])
        fs_list_raw = _query_fs_usage(
            auth, time_start_ms, time_end_ms,
            instance_no=str(inst), mounts=mounts, prod_key=FS_PRODKEY_VM,
        )
        item["diskList"] = [
            {"mount": fs.get("mount"),
             "usagePct": int(round(float(fs.get("usagePct")))) if fs.get("usagePct") is not None else 0}
            for fs in fs_list_raw
        ]
        return item

    def _cdb_worker(auth, task):
        kind, inst = task
        if kind == "VM":
            return _vm_worker(auth, inst)
        if kind == "CDB(MySQL)":
            return pair_stats(
                auth, "CDB(MySQL)", inst, mysql_name_map,
                DIM_KEY_MYSQL, PRODKEY_MYSQL,
                cpu_metric=MYSQL_METRIC_CPU, mem_metric=MYSQL_METRIC_MEM,
                query_agg="MAX", interval=INTERVAL_DEFAULT_MAX, parse_mode="MAX",
            )
        if kind == "CDB(PostgreSQL)":
            return pair_stats(
                auth, "CDB(PostgreSQL)", inst, pg_name_map,
                DIM_KEY_POSTGRES, PRODKEY_POSTGRES,
                cpu_metric=PG_METRIC_CPU, mem_metric=PG_METRIC_MEM,
                query_agg="AVG", interval=INTERVAL_DEFAULT_AVG, parse_mode="MAX",
            )
        # CDB(Redis)
        return pair_stats(
            auth, "CDB(Redis)", inst, redis_name_map,
            DIM_KEY_REDIS, PRODKEY_REDIS,
            cpu_metric=REDIS_METRIC_CPU, mem_metric=REDIS_METRIC_MEM,
            query_agg="MAX", interval=INTERVAL_DEFAULT_MAX, parse_mode="MAX",
        )

    tasks = (
        [("VM", inst) for inst in vm_nos]
        + [("CDB(MySQL)", inst) for inst in mysql_nos]
        + [("CDB(PostgreSQL)", inst) for inst in pg_nos]
        + [("CDB(Redis)", inst) for inst in redis_nos]
    )

    errors = []
    results = run_parallel(
        auth_info, tasks, _cdb_worker,
        max_workers=8,
        on_error=lambda task, exc: errors.append(exc),
    )
    if errors:
        raise errors[0]  # 기존 동작 보존: 인스턴스 조회 실패 시 전체 실패

    items = [r for r in results if r is not None]
    items.sort(key=lambda x: (x.get("resourceType") or "", x.get("instanceNo") or ""))
    return {"items": items}


def export_cloudinsight_excel(items: List[Dict]) -> BytesIO:
    wb = Workbook()
    ws = wb.active
    ws.title = "Cloud Insight"

    center_align = Alignment(horizontal="center", vertical="center", wrap_text=True)
    font_10 = Font(name="Malgun Gothic", size=10)
    thin_border = Border(left=Side(style="thin"), right=Side(style="thin"), top=Side(style="thin"),
                         bottom=Side(style="thin"))

    ws.append(["리소스", "서버명", "CPU Max(%)", "Memory Max(%)", "Disk Max(%)"])

    def _fmt_percent(val):
        try:
            return f"{float(val):.1f}"
        except (ValueError, TypeError):
            return "-"

    for item in items:
        disk_str = "-"
        if item.get("diskList"):
            lines = []
            for d in item["diskList"]:
                mnt = d.get("mount", "-")
                if len(mnt) == 3 and mnt.endswith("__"): mnt = f"{mnt[0]}:\\"
                val = d.get("usagePct", "-")
                lines.append(f"{mnt} : {val}")
            disk_str = "\n".join(lines)

        row = [
            item.get("resourceType", "-"),
            item.get("serverName", "-"),
            _fmt_percent(item.get("cpuMax")),
            _fmt_percent(item.get("memoryMax")),
            disk_str,
        ]
        ws.append(row)

    for row in ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=5):
        for cell in row:
            cell.font = font_10
            cell.alignment = center_align
            cell.border = thin_border

    ws.column_dimensions["A"].width = 20
    ws.column_dimensions["B"].width = 30
    ws.column_dimensions["E"].width = 25

    output = BytesIO()
    wb.save(output)
    output.seek(0)
    return output