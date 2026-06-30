"""
DB 목록 조회(get_mysql/postgres/cache)의 상세 enrich 출력 동등성 회귀 테스트.

병렬화(run_parallel) 전환 후에도 반환 구조/매핑이 기존과 동일해야 한다.
실제 네트워크 없이 APIManager.send_request와 맵 함수를 monkeypatch한다.
"""
import pytest


class Auth:
    access_key = "ak"
    secret_key = "sk"
    ncp_type = "gov"

    def __init__(self):
        self.url = None
        self.method = None
        self.req_path = None
        self.http_body = None
        self.api_key = None


# ── MySQL ────────────────────────────────────────────────────────────────────

def _mysql_list_resp():
    return {
        "getCloudMysqlInstanceListResponse": {
            "cloudMysqlInstanceList": [
                {"cloudMysqlInstanceNo": "m1", "vpcNo": "vpc-1", "subnetNo": "sub-1"},
                {"cloudMysqlInstanceNo": "m2", "vpcNo": "vpc-1", "subnetNo": "sub-1"},
            ]
        }
    }


def _mysql_detail(no):
    return {
        "getCloudMysqlInstanceDetailResponse": {
            "cloudMysqlInstanceList": [
                {
                    "accessControlGroupNoList": ["acg-1"],
                    "cloudMysqlServerInstanceList": [
                        {"vpcNo": "vpc-1", "subnetNo": "sub-1", "name": f"srv-{no}"}
                    ],
                }
            ]
        }
    }


def _patch_maps(monkeypatch, mod):
    monkeypatch.setattr(mod, "get_vpc_id_map", lambda auth: {"my-vpc": "vpc-1"})
    monkeypatch.setattr(mod, "get_subnet_id_map", lambda auth, region_code="KR": {"my-sub": "sub-1"})
    monkeypatch.setattr(mod, "get_acg_id_map", lambda auth, region_code="KR": {"my-acg": "acg-1"})


def test_get_mysql_enriches_in_order(monkeypatch):
    from ncp_service import mysql as mod

    _patch_maps(monkeypatch, mod)

    class FakeMgr:
        def __init__(self, auth):
            pass

        def send_request(self, method, url, body=None):
            if "getCloudMysqlInstanceList" in url:
                return _mysql_list_resp()
            if "getCloudMysqlInstanceDetail" in url:
                no = url.split("cloudMysqlInstanceNo=")[1]
                return _mysql_detail(no)
            return None

    monkeypatch.setattr(mod, "APIManager", FakeMgr)

    resp = mod.get_mysql(Auth(), vpc_no="vpc-1")
    lst = resp["getCloudMysqlInstanceListResponse"]["cloudMysqlInstanceList"]

    assert [i["cloudMysqlInstanceNo"] for i in lst] == ["m1", "m2"]
    for inst in lst:
        assert inst["vpcName"] == "my-vpc"
        assert inst["subnetName"] == "my-sub"
        assert inst["accessControlGroupNoList"] == ["acg-1"]
        assert inst["accessControlGroupNameList"] == ["my-acg"]
        srv = inst["cloudMysqlServerInstanceList"][0]
        assert srv["vpcName"] == "my-vpc"
        assert srv["subnetName"] == "my-sub"


def test_get_mysql_failure_isolated(monkeypatch):
    """한 인스턴스 상세 조회가 실패해도 나머지는 정상 enrich된다."""
    from ncp_service import mysql as mod

    _patch_maps(monkeypatch, mod)

    class FakeMgr:
        def __init__(self, auth):
            pass

        def send_request(self, method, url, body=None):
            if "getCloudMysqlInstanceList" in url:
                return _mysql_list_resp()
            if "getCloudMysqlInstanceDetail" in url:
                no = url.split("cloudMysqlInstanceNo=")[1]
                if no == "m2":
                    raise RuntimeError("detail boom")
                return _mysql_detail(no)
            return None

    monkeypatch.setattr(mod, "APIManager", FakeMgr)

    resp = mod.get_mysql(Auth(), vpc_no="vpc-1")
    lst = resp["getCloudMysqlInstanceListResponse"]["cloudMysqlInstanceList"]
    m1 = next(i for i in lst if i["cloudMysqlInstanceNo"] == "m1")
    m2 = next(i for i in lst if i["cloudMysqlInstanceNo"] == "m2")

    # m1은 완전 enrich
    assert m1["accessControlGroupNameList"] == ["my-acg"]
    # m2는 기본 매핑만(상세 실패), 그래도 vpcName은 채워짐
    assert m2["vpcName"] == "my-vpc"
    assert "accessControlGroupNameList" not in m2


# ── PostgreSQL ───────────────────────────────────────────────────────────────

def test_get_postgres_enriches_in_order(monkeypatch):
    from ncp_service import postgresql as mod

    _patch_maps(monkeypatch, mod)

    list_resp = {
        "getCloudPostgresqlInstanceListResponse": {
            "cloudPostgresqlInstanceList": [
                {"cloudPostgresqlInstanceNo": "p1", "vpcNo": "vpc-1", "subnetNo": "sub-1"},
                {"cloudPostgresqlInstanceNo": "p2", "vpcNo": "vpc-1", "subnetNo": "sub-1"},
            ]
        }
    }

    def detail(no):
        return {
            "getCloudPostgresqlInstanceDetailResponse": {
                "cloudPostgresqlInstanceList": [
                    {
                        "accessControlGroupNoList": ["acg-1"],
                        "cloudPostgresqlServerInstanceList": [
                            {"vpcNo": "vpc-1", "subnetNo": "sub-1"}
                        ],
                    }
                ]
            }
        }

    class FakeMgr:
        def __init__(self, auth):
            pass

        def send_request(self, method, url, body=None):
            if "getCloudPostgresqlInstanceList" in url:
                return list_resp
            if "getCloudPostgresqlInstanceDetail" in url:
                return detail(url.split("cloudPostgresqlInstanceNo=")[1])
            return None

    monkeypatch.setattr(mod, "APIManager", FakeMgr)

    resp = mod.get_postgres(Auth(), vpc_no="vpc-1")
    lst = resp["getCloudPostgresqlInstanceListResponse"]["cloudPostgresqlInstanceList"]
    assert [i["cloudPostgresqlInstanceNo"] for i in lst] == ["p1", "p2"]
    for inst in lst:
        assert inst["vpcName"] == "my-vpc"
        assert inst["accessControlGroupNameList"] == ["my-acg"]
        assert inst["cloudPostgresqlServerInstanceList"][0]["vpcName"] == "my-vpc"


# ── Redis(Cache) ─────────────────────────────────────────────────────────────

def test_get_cache_enriches_in_order(monkeypatch):
    from ncp_service import redis as mod

    _patch_maps(monkeypatch, mod)

    list_resp = {
        "getCloudCacheInstanceListResponse": {
            "cloudCacheInstanceList": [
                {"cloudCacheInstanceNo": "c1", "vpcNo": "vpc-1", "subnetNo": "sub-1"},
                {"cloudCacheInstanceNo": "c2", "vpcNo": "vpc-1", "subnetNo": "sub-1"},
            ]
        }
    }

    def detail(no):
        return {
            "getCloudCacheInstanceDetailResponse": {
                "cloudCacheInstanceList": [
                    {
                        "accessControlGroupNoList": ["acg-1"],
                        "configGroupName": "cfg",
                        "cloudCacheServerInstanceList": [
                            {"cloudCacheServerInstanceNo": "s1", "vpcNo": "vpc-1",
                             "subnetNo": "sub-1", "zoneCode": "KR-1"}
                        ],
                    }
                ]
            }
        }

    class FakeMgr:
        def __init__(self, auth):
            pass

        def send_request(self, method, url, body=None):
            if "getCloudCacheInstanceList" in url:
                return list_resp
            if "getCloudCacheInstanceDetail" in url:
                return detail(url.split("cloudCacheInstanceNo=")[1])
            return None

    monkeypatch.setattr(mod, "APIManager", FakeMgr)

    resp = mod.get_cache(Auth(), vpc_no="vpc-1")
    lst = resp["getCloudCacheInstanceListResponse"]["cloudCacheInstanceList"]
    assert [i["cloudCacheInstanceNo"] for i in lst] == ["c1", "c2"]
    for inst in lst:
        assert inst["vpcName"] == "my-vpc"
        assert inst["accessControlGroupNameList"] == ["my-acg"]
        assert inst["configGroupName"] == "cfg"
        assert inst["cloudCacheServerInstanceList"][0]["vpcName"] == "my-vpc"


# ── NKS ──────────────────────────────────────────────────────────────────────

def test_get_nks_list_attaches_nodes_in_order(monkeypatch):
    from ncp_service import nks as mod

    list_resp = {
        "clusters": [
            {"uuid": "u1", "nodePool": [{"name": "pool-a"}]},
            {"uuid": "u2", "nodePool": [{"name": "pool-a"}]},
        ]
    }

    def nodes(uuid):
        return {"nodes": [
            {"serverName": f"{uuid}-n1", "nodePoolName": "pool-a", "privateIp": "10.0.0.1",
             "serverImageName": "img", "serverSpec": "spec", "statusName": "RUN", "k8sStatus": "Ready"},
        ]}

    class FakeMgr:
        def __init__(self, auth):
            pass

        def send_request(self, method, url, body=None):
            if url.endswith("/clusters"):
                return list_resp
            if url.endswith("/nodes"):
                uuid = url.split("/clusters/")[1].split("/nodes")[0]
                return nodes(uuid)
            return None

    monkeypatch.setattr(mod, "APIManager", FakeMgr)

    resp = mod.get_nks_list(Auth())
    clusters = resp["clusters"]
    assert [c["uuid"] for c in clusters] == ["u1", "u2"]
    for c in clusters:
        pool_nodes = c["nodePool"][0]["nodes"]
        assert len(pool_nodes) == 1
        assert pool_nodes[0]["serverName"] == f"{c['uuid']}-n1"


# ── Server (private IP) ──────────────────────────────────────────────────────

def _server_list_resp():
    return {
        "getServerInstanceListResponse": {
            "serverInstanceList": [
                {"serverInstanceNo": "s1", "vpcNo": "vpc-1", "subnetNo": "sub-1"},
                {"serverInstanceNo": "s2", "vpcNo": "vpc-1", "subnetNo": "sub-1"},
            ]
        }
    }


def test_get_server_list_include_ip_parallel(monkeypatch):
    from ncp_service import server as mod

    monkeypatch.setattr(mod, "get_vpc_id_map", lambda auth: {"my-vpc": "vpc-1"})
    monkeypatch.setattr(mod, "get_subnet_id_map", lambda auth, region_code="KR": {"my-sub": "sub-1"})
    acg_calls = []
    monkeypatch.setattr(mod, "get_acg_id_map",
                        lambda auth, region_code="KR": acg_calls.append(1) or {"my-acg": "acg-1"})

    class FakeMgr:
        def __init__(self, auth):
            pass

        def send_request(self, method, url, body=None):
            return _server_list_resp()

    monkeypatch.setattr(mod, "APIManager", FakeMgr)
    monkeypatch.setattr(mod, "get_private_ips",
                        lambda auth, no, region: [{"ip": f"10.0.0.{no[-1]}", "acgNames": ["my-acg"]}])

    resp = mod.get_server_list(Auth(), vpc_no="vpc-1", include_ip=True)
    servers = resp["getServerInstanceListResponse"]["serverInstanceList"]
    assert [s["serverInstanceNo"] for s in servers] == ["s1", "s2"]
    for s in servers:
        assert s["vpcName"] == "my-vpc"
        assert s["subnetName"] == "my-sub"
        assert s["privateIps"] == [f"10.0.0.{s['serverInstanceNo'][-1]}"]
    # ACG 맵은 병렬 호출 전에 prewarm으로 (적어도) 한 번 호출됨
    assert len(acg_calls) >= 1


def test_get_server_list_without_ip_skips_private_ip_calls(monkeypatch):
    from ncp_service import server as mod

    monkeypatch.setattr(mod, "get_vpc_id_map", lambda auth: {})
    monkeypatch.setattr(mod, "get_subnet_id_map", lambda auth, region_code="KR": {})

    class FakeMgr:
        def __init__(self, auth):
            pass

        def send_request(self, method, url, body=None):
            return _server_list_resp()

    monkeypatch.setattr(mod, "APIManager", FakeMgr)

    def _boom(*a, **k):
        raise AssertionError("include_ip=False인데 get_private_ips가 호출됨")

    monkeypatch.setattr(mod, "get_private_ips", _boom)

    resp = mod.get_server_list(Auth(), vpc_no="vpc-1", include_ip=False)
    servers = resp["getServerInstanceListResponse"]["serverInstanceList"]
    assert len(servers) == 2
    assert all("privateIps" not in s for s in servers)


# ── Cloud Insight (메트릭) ───────────────────────────────────────────────────

def _patch_ci_maps(monkeypatch, mod):
    monkeypatch.setattr(mod, "get_vm_map", lambda a, v, region_code="KR": {"vm2": "web-2", "vm1": "web-1"})
    monkeypatch.setattr(mod, "get_mysql_map", lambda a, v, region_code="KR": {"my1": "db-1"})
    monkeypatch.setattr(mod, "get_pg_map", lambda a, v, region_code="KR": {})
    monkeypatch.setattr(mod, "get_redis_map", lambda a, v, region_code="KR": {})
    monkeypatch.setattr(mod, "_get_mounts_for_server", lambda name: [])
    monkeypatch.setattr(mod, "_query_fs_usage", lambda *a, **k: [])


def test_cloudinsight_parallel_sorted_output(monkeypatch):
    from ncp_service import cloudinsight as mod

    _patch_ci_maps(monkeypatch, mod)
    monkeypatch.setattr(
        mod, "_query_instance_stats",
        lambda *a, **k: (50.0, 60.0, {"cpu_ts": None, "mem_ts": None}),
    )

    out = mod.get_cloudinsight_daily_max(Auth(), {
        "date": "2026-06-30", "vpcNo": "vpc-1",
        "resourceKinds": {"vm": True, "cdb": True},
    })
    items = out["items"]
    assert len(items) == 3  # VM 2 + MySQL 1

    # 마지막 sort(resourceType, instanceNo) 보존
    keys = [(i["resourceType"], i["instanceNo"]) for i in items]
    assert keys == sorted(keys)

    names = {i["instanceNo"]: i["serverName"] for i in items}
    assert names["vm1"] == "web-1"
    assert names["vm2"] == "web-2"
    assert names["my1"] == "db-1"
    for i in items:
        assert i["cpuMax"] == 50.0
        assert i["memoryMax"] == 60.0


def test_cloudinsight_propagates_instance_failure(monkeypatch):
    """무회귀: 한 인스턴스 메트릭 조회 실패 시 기존처럼 전체가 실패한다."""
    from ncp_service import cloudinsight as mod

    _patch_ci_maps(monkeypatch, mod)

    def boom(*a, **k):
        raise RuntimeError("ci fail")

    monkeypatch.setattr(mod, "_query_instance_stats", boom)

    with pytest.raises(RuntimeError, match="ci fail"):
        mod.get_cloudinsight_daily_max(Auth(), {
            "date": "2026-06-30", "vpcNo": "vpc-1",
            "resourceKinds": {"vm": True},
        })
