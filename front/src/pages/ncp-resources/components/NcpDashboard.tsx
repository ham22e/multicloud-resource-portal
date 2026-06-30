type Props = {
  accountAlias: string;
  provider: string;
  region: string;
};

export default function NcpDashboard({ accountAlias, provider, region }: Props) {
  return (
    <div className="network-resource-page">
      <section className="network-resource-page__dashboard">
        <h2 className="network-resource-page__dashboard-title">Dashboard</h2>
        <p className="network-resource-page__dashboard-subtitle">
          계정 정보를 확인하고, 리소스 화면에서 조회할 메뉴를 선택해 주세요.
        </p>
        <div className="network-resource-page__dashboard-cards" aria-live="polite">
          <div className="network-resource-page__dashboard-card">
            <p className="network-resource-page__dashboard-kpi-label">계정</p>
            <p className="network-resource-page__dashboard-kpi-value">{accountAlias}</p>
            <p className="network-resource-page__dashboard-kpi-meta">{provider}</p>
          </div>
          <div className="network-resource-page__dashboard-card">
            <p className="network-resource-page__dashboard-kpi-label">리전</p>
            <p className="network-resource-page__dashboard-kpi-value">{region}</p>
            <p className="network-resource-page__dashboard-kpi-meta">조회 기준 리전</p>
          </div>
        </div>
      </section>
    </div>
  );
}
