from ktc_service.api_manager import KtcAPIManager
from ktc_service.auth_info import KtcAuthInfo


# 방화벽 조회
def get_firewall(auth_info: KtcAuthInfo):
    try:
        api_manager = KtcAPIManager(auth_info)
        page = 1
        size = 500  # 최대 사이즈 : 2000

        all_rules = []

        while True:
            response = api_manager.send_request('GET', f'/nsm/v1/firewall/policy?page={page}&size={size}')

            if not isinstance(response, dict):
                break

            rules = response.get("data", [])
            all_rules.extend(rules)

            pagination = response.get("pagination", {})
            total = pagination.get("total", 0)

            if page * size >= total:
                break
            page += 1  # 다음 페이지로

        result = []
        no = 1

        for rule in all_rules:
            srcintf_list = rule.get("srcInterface") or [{}]
            dstintf_list = rule.get("dstInterface") or [{}]

            srcintf = srcintf_list[0] if isinstance(srcintf_list, list) and len(srcintf_list) > 0 else {}
            dstintf = dstintf_list[0] if isinstance(dstintf_list, list) and len(dstintf_list) > 0 else {}

            # 여러 개의 srcaddr, dstaddr를 콤마(또는 br)로 묶기
            srcaddrs = rule.get("srcAddress", [])
            dstaddrs = rule.get("dstAddress", [])
            src_cidrs = "<br>".join(addr.get("name", "-") for addr in srcaddrs) if srcaddrs else "-"
            dst_cidrs = "<br>".join(addr.get("name", "-") for addr in dstaddrs) if dstaddrs else "-"

            # 서비스 / 포트 파싱
            services_list = rule.get("services") or [{}]
            service = services_list[0] if isinstance(services_list, list) and len(services_list) > 0 else {}
            protocol = service.get("protocol", "-")

            if protocol.upper() == "ALL":
                destination_port = "-"
            else:
                start_port = service.get("startPort")
                end_port = service.get("endPort")

                if start_port and end_port and start_port != end_port:
                    destination_port = f"{start_port}-{end_port}"
                elif start_port:
                    destination_port = str(start_port)
                else:
                    destination_port = "-"

            result.append({
                "no": no,
                "action": rule.get("action", "-"),
                "source_network": srcintf.get("name", "-"),
                "source_cidr": src_cidrs,
                "protocol": protocol,
                "destination_network": dstintf.get("name", "-"),
                "destination_cidr": dst_cidrs,
                "destination_port": destination_port,
                "status": rule.get("status", "-"),
                "comments": rule.get("comment") or "-"
            })

            no += 1

        return {"firewalls": result}

    except Exception as e:
        raise Exception(f"{str(e)}")