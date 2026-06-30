import CdbDetailPanel from "../../account-resources/components/CdbDetailPanel";
import type { AnyResourceRow, NcpLoadBalancerRow } from "../../account-resources/accountResourcesTypes";
import {
  getCdbServerRecord,
  getCdbServerName,
  getCdbServerRole,
  getCdbServerStatus,
  getCdbStorageUsedText,
} from "../../account-resources/accountResourcesRowAdapters";
import {
  asRecord,
  formatBooleanText,
  formatDateTime,
  toGbText,
  toStringArray,
  toText,
} from "../../account-resources/accountResourcesUtils";
import type { CdbEngine } from "../../../shared/constants/resourceConfig";

export type NksDetailTab = "detail" | "nodepool" | "node" | "access";

type NcpNksDetailPanelProps = {
  row: AnyResourceRow;
  nksDetailTab: NksDetailTab;
  onChangeNksDetailTab: (tab: NksDetailTab) => void;
};

export function NcpNksDetailPanel({
  row,
  nksDetailTab,
  onChangeNksDetailTab,
}: NcpNksDetailPanelProps) {
  const raw = asRecord(row.raw) ?? {};
  const nodePools = Array.isArray(raw.nodePool)
    ? (raw.nodePool as Array<Record<string, unknown>>)
    : [];
  const normalizedNodePools = nodePools.map((pool, index) => {
    const nodes = Array.isArray(pool.nodes)
      ? (pool.nodes as Array<Record<string, unknown>>)
      : [];
    return {
      key: `${toText(pool.name, `nodepool-${index}`)}-${index}`,
      name: toText(pool.name, "-"),
      nodeCount: toText(pool.nodeCount, "-"),
      status: toText(pool.status, "-"),
      k8sVersion: toText(pool.k8sVersion, "-"),
      serverSpecCode: toText(pool.serverSpecCode, "-"),
      subnetText:
        toStringArray(pool.subnetNameList)
          .filter((item) => item.trim().length > 0)
          .join(", ") || "-",
      nodes: nodes.map((node) => ({
        nodePoolName: toText(node.nodePoolName, "-"),
        serverName: toText(node.serverName, "-"),
        privateIp: toText(node.privateIp, "-"),
        statusName: toText(node.statusName, "-"),
        k8sStatus: toText(node.k8sStatus, "-"),
        serverImageName: toText(node.serverImageName, "-"),
        serverSpec: toText(node.serverSpec, "-"),
      })),
    };
  });
  const nodePoolNames = normalizedNodePools
    .map((pool) => pool.name)
    .filter((name) => name !== "-")
    .join(", ") || "-";
  const nodePoolSubnetText = normalizedNodePools
    .map((pool) => pool.subnetText)
    .filter((text) => text !== "-")
    .join(", ") || "-";
  const allNodes = normalizedNodePools.flatMap((pool) => pool.nodes);
  const nodeSummary = {
    total: allNodes.length,
    running: allNodes.filter((node) => node.statusName.toLowerCase().includes("running")).length,
    ready: allNodes.filter((node) => node.k8sStatus.toLowerCase().includes("ready")).length,
  };
  const acgText = toText(raw.acgName, "-");
  const acgNoText = toText(raw.acgNo, "-");
  const subnetText = toStringArray(raw.subnetNameList).join(", ") || toText(raw.subnetName, "-");

  return (
    <section className="account-resource-page__cdb-panel">
      <div className="account-resource-page__nks-tabs">
        <button type="button" className={`account-resource-page__nks-tab ${nksDetailTab === "detail" ? "is-active" : ""}`} onClick={() => onChangeNksDetailTab("detail")}>
          상세정보
        </button>
        <button type="button" className={`account-resource-page__nks-tab ${nksDetailTab === "nodepool" ? "is-active" : ""}`} onClick={() => onChangeNksDetailTab("nodepool")}>
          노드풀
        </button>
        <button type="button" className={`account-resource-page__nks-tab ${nksDetailTab === "node" ? "is-active" : ""}`} onClick={() => onChangeNksDetailTab("node")}>
          노드
        </button>
        <button type="button" className={`account-resource-page__nks-tab ${nksDetailTab === "access" ? "is-active" : ""}`} onClick={() => onChangeNksDetailTab("access")}>
          액세스
        </button>
      </div>

      {nksDetailTab === "detail" ? (
        <div className="account-resource-page__cdb-layout account-resource-page__nks-detail-layout">
          <div className="account-resource-page__cdb-detail-grid">
            <p className="account-resource-page__cdb-section-title">클러스터</p>
            <p />
            <p className="account-resource-page__cdb-detail-label">Cluster 이름</p>
            <p className="account-resource-page__cdb-detail-value">{toText(raw.name, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">상태</p>
            <p className="account-resource-page__cdb-detail-value">{toText(row.status, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">Kubernetes 버전</p>
            <p className="account-resource-page__cdb-detail-value">{toText(raw.k8sVersion, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">하이퍼바이저</p>
            <p className="account-resource-page__cdb-detail-value">{toText(raw.hypervisorCode, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">노드 수</p>
            <p className="account-resource-page__cdb-detail-value">{toText(raw.nodeCount, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">최대 노드 수</p>
            <p className="account-resource-page__cdb-detail-value">{toText(raw.nodeMaxCount, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">노드풀</p>
            <p className="account-resource-page__cdb-detail-value">{nodePoolNames}</p>
            <p className="account-resource-page__cdb-detail-label">생성 일시</p>
            <p className="account-resource-page__cdb-detail-value">{formatDateTime(raw.createdAt)}</p>
            <p className="account-resource-page__cdb-detail-label">수정 일시</p>
            <p className="account-resource-page__cdb-detail-value">{formatDateTime(raw.updatedAt)}</p>
            <p className="account-resource-page__cdb-detail-label">ACG</p>
            <p className="account-resource-page__cdb-detail-value">{acgText === "-" ? "-" : `${acgText} (${acgNoText})`}</p>
          </div>
          <div className="account-resource-page__cdb-detail-grid">
            <p className="account-resource-page__cdb-section-title">네트워크</p>
            <p />
            <p className="account-resource-page__cdb-detail-label">Endpoint</p>
            <p className="account-resource-page__cdb-detail-value">{toText(raw.endpoint, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">VPC</p>
            <p className="account-resource-page__cdb-detail-value">{toText(raw.vpcName, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">Zone</p>
            <p className="account-resource-page__cdb-detail-value">{toText(raw.zoneCode, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">Subnet</p>
            <p className="account-resource-page__cdb-detail-value">{subnetText}</p>
            <p className="account-resource-page__cdb-detail-label">LB Public Subnet</p>
            <p className="account-resource-page__cdb-detail-value">{toText(raw.lbPublicSubnetName, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">LB Private Subnet</p>
            <p className="account-resource-page__cdb-detail-value">{toText(raw.lbPrivateSubnetName, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">네트워크 플러그인</p>
            <p className="account-resource-page__cdb-detail-value">{toText(raw.kubeNetworkPlugin, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">노드풀 Subnet</p>
            <p className="account-resource-page__cdb-detail-value">{nodePoolSubnetText}</p>
          </div>
        </div>
      ) : null}

      {nksDetailTab === "nodepool" ? (
        <div className="account-resource-page__nks-pane">
          <div className="account-resource-page__nks-node-summary">
            <span>노드풀 {normalizedNodePools.length}개</span>
            <span>총 노드 {nodeSummary.total}개</span>
          </div>
          <div className="account-resource-page__nks-node-table-wrap">
            <table className="account-resource-page__nks-node-table">
              <thead>
                <tr>
                  <th>노드풀명</th>
                  <th>노드 수</th>
                  <th>상태</th>
                  <th>K8s 버전</th>
                  <th>서버 스펙 코드</th>
                  <th>Subnet</th>
                </tr>
              </thead>
              <tbody>
                {normalizedNodePools.length > 0 ? (
                  normalizedNodePools.map((pool) => (
                    <tr key={pool.key}>
                      <td>{pool.name}</td>
                      <td>{pool.nodeCount}</td>
                      <td>{pool.status}</td>
                      <td>{pool.k8sVersion}</td>
                      <td>{pool.serverSpecCode}</td>
                      <td>{pool.subnetText}</td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={6}>노드풀 정보가 없습니다.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {nksDetailTab === "node" ? (
        <div className="account-resource-page__nks-pane">
          <div className="account-resource-page__nks-node-summary">
            <span>총 노드 {nodeSummary.total}개</span>
            <span>Running {nodeSummary.running}개</span>
            <span>Ready {nodeSummary.ready}개</span>
          </div>
          <div className="account-resource-page__nks-node-table-wrap">
            <table className="account-resource-page__nks-node-table">
              <thead>
                <tr>
                  <th>노드풀</th>
                  <th>노드명</th>
                  <th>Private IP</th>
                  <th>서버 상태</th>
                  <th>K8s 상태</th>
                  <th>이미지</th>
                  <th>스펙</th>
                </tr>
              </thead>
              <tbody>
                {allNodes.length > 0 ? (
                  allNodes.map((node, idx) => (
                    <tr key={`${node.nodePoolName}-${node.serverName}-${idx}`}>
                      <td>{node.nodePoolName}</td>
                      <td>{node.serverName}</td>
                      <td>{node.privateIp}</td>
                      <td>{node.statusName}</td>
                      <td>{node.k8sStatus}</td>
                      <td>{node.serverImageName}</td>
                      <td>{node.serverSpec}</td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={7}>노드 정보가 없습니다.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {nksDetailTab === "access" ? (
        <div className="account-resource-page__nks-pane">
          <div className="account-resource-page__cdb-detail-grid">
            <p className="account-resource-page__cdb-section-title">액세스</p>
            <p />
            <p className="account-resource-page__cdb-detail-label">인증 타입</p>
            <p className="account-resource-page__cdb-detail-value">{toText(raw.authType, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">IAM 인증</p>
            <p className="account-resource-page__cdb-detail-value">{raw.iamAuth === true ? "Y" : raw.iamAuth === false ? "N" : "-"}</p>
            <p className="account-resource-page__cdb-detail-label">기본 IAM 인증</p>
            <p className="account-resource-page__cdb-detail-value">{raw.isDefaultIamAuth === true ? "Y" : raw.isDefaultIamAuth === false ? "N" : "-"}</p>
            <p className="account-resource-page__cdb-detail-label">로그인 키</p>
            <p className="account-resource-page__cdb-detail-value">{toText(raw.loginKeyName, "-")}</p>
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function NcpLoadBalancerDetailPanel({ row }: { row: AnyResourceRow }) {
  const lb = row as NcpLoadBalancerRow;

  return (
    <section className="account-resource-page__cdb-panel">
      <div className="account-resource-page__cdb-panel-head">
        <p className="account-resource-page__cdb-panel-title">상세정보</p>
        <p className="account-resource-page__cdb-panel-sub">{toText(lb.name, "-")}</p>
      </div>
      <div className="account-resource-page__cdb-layout">
        <div className="account-resource-page__cdb-detail-grid">
          <p className="account-resource-page__cdb-detail-label">로드밸런서 이름</p>
          <p className="account-resource-page__cdb-detail-value">{toText(lb.name, "-")}</p>
          <p className="account-resource-page__cdb-detail-label">상태</p>
          <p className="account-resource-page__cdb-detail-value">{toText(lb.status, "-")}</p>
          <p className="account-resource-page__cdb-detail-label">VPC</p>
          <p className="account-resource-page__cdb-detail-value">{toText(lb.vpcName, "-")}</p>
          <p className="account-resource-page__cdb-detail-label">네트워크</p>
          <p className="account-resource-page__cdb-detail-value">{toText(lb.network, "-")}</p>
        </div>
        <div className="account-resource-page__cdb-detail-grid">
          <p className="account-resource-page__cdb-detail-label">접속 정보</p>
          <p className="account-resource-page__cdb-detail-value">{toText(lb.domain, "-")}</p>
          <p className="account-resource-page__cdb-detail-label">IP</p>
          <p className="account-resource-page__cdb-detail-value">{toText(lb.ip, "-")}</p>
          <p className="account-resource-page__cdb-detail-label">유형</p>
          <p className="account-resource-page__cdb-detail-value">{toText(lb.type, "-")}</p>
          <p className="account-resource-page__cdb-detail-label">부하 처리 성능</p>
          <p className="account-resource-page__cdb-detail-value">{toText(lb.throughput, "-")}</p>
        </div>
      </div>
    </section>
  );
}

type NcpCdbExpandedPanelProps = {
  row: AnyResourceRow;
  cdbEngine: Exclude<CdbEngine, "backup">;
  isAcgLoadingForCdb: boolean;
};

export function NcpCdbExpandedPanel({
  row,
  cdbEngine,
  isAcgLoadingForCdb,
}: NcpCdbExpandedPanelProps) {
  const raw = asRecord(row.raw) as Record<string, unknown> | undefined;
  if (!raw) return null;

  const serverListRaw =
    cdbEngine === "mysql"
      ? raw.cloudMysqlServerInstanceList
      : cdbEngine === "postgres"
        ? raw.cloudPostgresqlServerInstanceList
        : raw.cloudCacheServerInstanceList;
  const serverRecords = Array.isArray(serverListRaw)
    ? serverListRaw
        .map((item) => asRecord(item))
        .filter((item): item is Record<string, unknown> => Boolean(item))
    : [];
  const selectedServerNo = toText((row as Record<string, unknown>).selectedServerNo, "").trim();
  const serverRecord =
    (selectedServerNo
      ? serverRecords.find((server) => toText(
          cdbEngine === "mysql"
            ? server.cloudMysqlServerInstanceNo
            : cdbEngine === "postgres"
              ? server.cloudPostgresqlServerInstanceNo
              : server.cloudCacheServerInstanceNo,
          "",
        ).trim() === selectedServerNo)
      : undefined) ??
    serverRecords[0] ??
    getCdbServerRecord(raw, cdbEngine);

  if (!serverRecord) {
    return (
      <section className="account-resource-page__cdb-panel">
        <p className="account-resource-page__cdb-empty">연결된 DB 서버 정보가 없습니다.</p>
      </section>
    );
  }

  const serverName = getCdbServerName(serverRecord, cdbEngine);
  const roleText = getCdbServerRole(serverRecord, cdbEngine);
  const serverStatus = getCdbServerStatus(serverRecord, cdbEngine);
  const privateIp = toText(serverRecord.privateIp, "-");
  const privateDomain = toText(serverRecord.privateDomain, "-");
  const publicDomain = toText(serverRecord.publicDomain, "-");
  const serverAcgNames = toStringArray(serverRecord.accessControlGroupNameList);
  const serverAcgNos = toStringArray(serverRecord.accessControlGroupNoList);
  const acgNames = Array.from(new Set([
    ...toStringArray(raw.accessControlGroupNameList),
    ...serverAcgNames,
    ...toStringArray(raw.acgNameList),
    ...toStringArray(serverRecord.acgNameList),
  ]));
  const acgNos = Array.from(new Set([
    ...toStringArray(raw.accessControlGroupNoList),
    ...serverAcgNos,
    ...toStringArray(raw.acgNoList),
    ...toStringArray(serverRecord.acgNoList),
  ]));
  const acgDisplay = acgNames.length > 0 || acgNos.length > 0
    ? `${acgNames.join(", ")}${acgNos.length > 0 ? ` (${acgNos.join(", ")})` : ""}`
    : isAcgLoadingForCdb
      ? "조회중..."
      : "-";
  const usedStorage = getCdbStorageUsedText(serverRecord.usedDataStorageSize);
  const totalStorage = toGbText(serverRecord.dataStorageSize, "-");
  const subnetVisibility = serverRecord.isPublicSubnet === true ? "Public" : serverRecord.isPublicSubnet === false ? "Private" : "-";
  const createdAt = formatDateTime(raw.createDate ?? serverRecord.createDate);
  const uptimeAt = formatDateTime(serverRecord.uptime);
  const vpc = toText(serverRecord.vpcName ?? raw.vpcName, "-");
  const subnet = toText(serverRecord.subnetName ?? raw.subnetName, "-");
  const zone = toText(serverRecord.zoneCode, "-");
  const cpu = toText(serverRecord.cpuCount, "-");
  const haText = formatBooleanText(raw.isHa);
  const multiZoneText = formatBooleanText(raw.isMultiZone);
  const configText = toText(row.config, "-");
  const clusterRoleText = toText(
    asRecord(raw.role)?.codeName ?? asRecord(raw.role)?.code,
    "-",
  );
  const generationText = toText((row as Record<string, unknown>).generation, "-");
  const isCacheCdb = cdbEngine === "redis";
  const cacheMode = toText(asRecord(raw.role)?.code, "-");
  const isStandaloneCache = isCacheCdb && (clusterRoleText === "Stand Alone" || cacheMode.toUpperCase() === "A");
  const cacheServerPrefix = (() => {
    if (!isCacheCdb) return "-";
    const name = serverName;
    const matched = name.match(/^(.*)-\d{3}-[^-]+$/);
    return matched?.[1] ? matched[1] : name.split("-").slice(0, 2).join("-") || name;
  })();
  const cacheMasterCount = isCacheCdb
    ? isStandaloneCache
      ? "1"
      : String(
          serverRecords.filter((server) => {
            const roleCode = toText(asRecord(server.cloudCacheServerRole)?.code, "").toUpperCase();
            return roleCode === "M";
          }).length,
        )
    : "-";
  const subnetDisplay = [subnet, zone, subnetVisibility].filter((value) => value && value !== "-").join(" | ") || "-";

  if (isCacheCdb) {
    return (
      <section className="account-resource-page__cdb-panel">
        <div className="account-resource-page__cdb-panel-head">
          <p className="account-resource-page__cdb-panel-title">상세정보</p>
          <p className="account-resource-page__cdb-panel-sub">{toText(row.name, "-")}</p>
        </div>
        <div className="account-resource-page__cdb-layout">
          <div className="account-resource-page__cdb-detail-grid">
            <p className="account-resource-page__cdb-detail-label">서비스 이름</p>
            <p className="account-resource-page__cdb-detail-value">{toText(row.name, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">Cache Server 이름</p>
            <p className="account-resource-page__cdb-detail-value">{serverName}</p>
            <p className="account-resource-page__cdb-detail-label">DB Server Prefix</p>
            <p className="account-resource-page__cdb-detail-value">{cacheServerPrefix}</p>
            <p className="account-resource-page__cdb-detail-label">Mode</p>
            <p className="account-resource-page__cdb-detail-value">{cacheMode}</p>
            <p className="account-resource-page__cdb-detail-label">Master node 수</p>
            <p className="account-resource-page__cdb-detail-value">{cacheMasterCount}</p>
            <p className="account-resource-page__cdb-detail-label">상태</p>
            <p className="account-resource-page__cdb-detail-value">{serverStatus}</p>
            <p className="account-resource-page__cdb-detail-label">생성 일시</p>
            <p className="account-resource-page__cdb-detail-value">{createdAt}</p>
            <p className="account-resource-page__cdb-detail-label">구동 일시</p>
            <p className="account-resource-page__cdb-detail-value">{uptimeAt}</p>
            <p className="account-resource-page__cdb-detail-label">Private 도메인</p>
            <p className="account-resource-page__cdb-detail-value">{privateDomain}</p>
            <p className="account-resource-page__cdb-detail-label">ACG</p>
            <p className="account-resource-page__cdb-detail-value">{acgDisplay}</p>
          </div>
          <div className="account-resource-page__cdb-detail-grid">
            <p className="account-resource-page__cdb-detail-label">Cluster Role</p>
            <p className="account-resource-page__cdb-detail-value">{clusterRoleText}</p>
            <p className="account-resource-page__cdb-detail-label">서버 세대</p>
            <p className="account-resource-page__cdb-detail-value">{generationText}</p>
            <p className="account-resource-page__cdb-detail-label">서버 사양</p>
            <p className="account-resource-page__cdb-detail-value">{`${cpu}vCPU, ${toGbText(serverRecord.memorySize, "-")}GB Mem`}</p>
            <p className="account-resource-page__cdb-detail-label">VPC</p>
            <p className="account-resource-page__cdb-detail-value">{vpc}</p>
            <p className="account-resource-page__cdb-detail-label">리전</p>
            <p className="account-resource-page__cdb-detail-value">{toText(serverRecord.regionCode ?? raw.regionCode, "-")}</p>
            <p className="account-resource-page__cdb-detail-label">Subnet</p>
            <p className="account-resource-page__cdb-detail-value">{subnetDisplay}</p>
            <p className="account-resource-page__cdb-detail-label">고가용성</p>
            <p className="account-resource-page__cdb-detail-value">{haText}</p>
            <p className="account-resource-page__cdb-detail-label">DB Config</p>
            <p className="account-resource-page__cdb-detail-value">{configText}</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <CdbDetailPanel
      title={toText(row.name, "-")}
      subtitle={`${toText(row.dbType, "-")} / ${serverName}`}
      serviceName={toText(row.name, "-")}
      serverName={serverName}
      privateDomain={privateDomain}
      publicDomain={isCacheCdb || publicDomain === "-" ? undefined : publicDomain}
      serverStatus={serverStatus}
      createdAt={createdAt}
      uptimeAt={uptimeAt}
      storageText={isCacheCdb ? undefined : `${usedStorage} / ${totalStorage} GB`}
      acgDisplay={acgDisplay}
      vpc={vpc}
      region={toText(serverRecord.regionCode ?? raw.regionCode, "-")}
      subnetDisplay={subnetDisplay}
      privateIp={isCacheCdb ? undefined : privateIp}
      haText={haText}
      multiZoneText={isCacheCdb ? undefined : multiZoneText}
      clusterRoleText={isCacheCdb ? clusterRoleText : undefined}
      roleText={roleText}
      generationText={generationText === "-" ? undefined : generationText}
      serverTypeText={`${cpu}vCPU, ${toGbText(serverRecord.memorySize, "-")}GB Mem`}
      configText={cdbEngine === "mysql" ? undefined : configText}
      serviceNameLabel={isCacheCdb ? "Cache Service 이름" : undefined}
      serverNameLabel={isCacheCdb ? "Cache Server 이름" : undefined}
      roleLabel={isCacheCdb ? "Cache Server Role" : undefined}
      serverTypeLabel={isCacheCdb ? "Cache Server 타입" : undefined}
      configLabel={isCacheCdb ? "Config Group" : undefined}
    />
  );
}
