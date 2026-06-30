type Props = {
  title: string;
  subtitle: string;
  serviceName: string;
  serverName: string;
  privateDomain: string;
  publicDomain?: string;
  serverStatus: string;
  createdAt: string;
  uptimeAt: string;
  storageText?: string;
  acgDisplay: string;
  vpc: string;
  region: string;
  subnetDisplay: string;
  privateIp?: string;
  haText: string;
  multiZoneText?: string;
  roleText: string;
  generationText?: string;
  clusterRoleText?: string;
  serverTypeText: string;
  configText?: string;
  serviceNameLabel?: string;
  serverNameLabel?: string;
  roleLabel?: string;
  serverTypeLabel?: string;
  configLabel?: string;
};

export default function CdbDetailPanel({
  title,
  subtitle,
  serviceName,
  serverName,
  privateDomain,
  publicDomain,
  serverStatus,
  createdAt,
  uptimeAt,
  storageText,
  acgDisplay,
  vpc,
  region,
  subnetDisplay,
  privateIp,
  haText,
  multiZoneText,
  roleText,
  generationText,
  clusterRoleText,
  serverTypeText,
  configText,
  serviceNameLabel = "DB Service 이름",
  serverNameLabel = "DB Server 이름",
  roleLabel = "DB Role",
  serverTypeLabel = "DB Server 타입",
  configLabel = "Database Config",
}: Props) {
  return (
    <section className="account-resource-page__cdb-panel">
      <div className="account-resource-page__cdb-panel-head">
        <p className="account-resource-page__cdb-panel-title">{title}</p>
        <p className="account-resource-page__cdb-panel-sub">{subtitle}</p>
      </div>
      <div className="account-resource-page__cdb-layout">
        <div className="account-resource-page__cdb-detail-grid">
          <p className="account-resource-page__cdb-section-title">기본 정보</p>
          <p />
          <p className="account-resource-page__cdb-detail-label">{serviceNameLabel}</p>
          <p className="account-resource-page__cdb-detail-value">{serviceName}</p>
          <p className="account-resource-page__cdb-detail-label">{serverNameLabel}</p>
          <p className="account-resource-page__cdb-detail-value">{serverName}</p>
          <p className="account-resource-page__cdb-detail-label">Private 도메인</p>
          <p className="account-resource-page__cdb-detail-value">{privateDomain}</p>
          {publicDomain !== undefined ? (
            <>
              <p className="account-resource-page__cdb-detail-label">Public 도메인</p>
              <p className="account-resource-page__cdb-detail-value">{publicDomain}</p>
            </>
          ) : null}
          <p className="account-resource-page__cdb-detail-label">상태</p>
          <p className="account-resource-page__cdb-detail-value">{serverStatus}</p>
          <p className="account-resource-page__cdb-detail-label">생성 일시</p>
          <p className="account-resource-page__cdb-detail-value">{createdAt}</p>
          <p className="account-resource-page__cdb-detail-label">구동 일시</p>
          <p className="account-resource-page__cdb-detail-value">{uptimeAt}</p>
          {storageText !== undefined ? (
            <>
              <p className="account-resource-page__cdb-detail-label">데이터 스토리지 용량</p>
              <p className="account-resource-page__cdb-detail-value">{storageText}</p>
            </>
          ) : null}
          <p className="account-resource-page__cdb-detail-label">ACG</p>
          <p className="account-resource-page__cdb-detail-value">{acgDisplay}</p>
        </div>
        <div className="account-resource-page__cdb-detail-grid">
          <p className="account-resource-page__cdb-section-title">네트워크 / 엔진</p>
          <p />
          <p className="account-resource-page__cdb-detail-label">VPC</p>
          <p className="account-resource-page__cdb-detail-value">{vpc}</p>
          <p className="account-resource-page__cdb-detail-label">리전</p>
          <p className="account-resource-page__cdb-detail-value">{region}</p>
          <p className="account-resource-page__cdb-detail-label">Subnet</p>
          <p className="account-resource-page__cdb-detail-value">{subnetDisplay}</p>
          {privateIp !== undefined ? (
            <>
              <p className="account-resource-page__cdb-detail-label">사설 IP</p>
              <p className="account-resource-page__cdb-detail-value">{privateIp}</p>
            </>
          ) : null}
          <p className="account-resource-page__cdb-detail-label">고가용성</p>
          <p className="account-resource-page__cdb-detail-value">{haText}</p>
          {multiZoneText !== undefined ? (
            <>
              <p className="account-resource-page__cdb-detail-label">Multi Zone</p>
              <p className="account-resource-page__cdb-detail-value">{multiZoneText}</p>
            </>
          ) : null}
          {clusterRoleText !== undefined ? (
            <>
              <p className="account-resource-page__cdb-detail-label">Cluster Role</p>
              <p className="account-resource-page__cdb-detail-value">{clusterRoleText}</p>
            </>
          ) : null}
          {generationText !== undefined ? (
            <>
              <p className="account-resource-page__cdb-detail-label">세대</p>
              <p className="account-resource-page__cdb-detail-value">{generationText}</p>
            </>
          ) : null}
          <p className="account-resource-page__cdb-detail-label">{roleLabel}</p>
          <p className="account-resource-page__cdb-detail-value">{roleText}</p>
          <p className="account-resource-page__cdb-detail-label">{serverTypeLabel}</p>
          <p className="account-resource-page__cdb-detail-value">{serverTypeText}</p>
          {configText !== undefined ? (
            <>
              <p className="account-resource-page__cdb-detail-label">{configLabel}</p>
              <p className="account-resource-page__cdb-detail-value">{configText}</p>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
