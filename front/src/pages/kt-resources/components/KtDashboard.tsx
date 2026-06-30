type KtDashboardProps = {
  accountAlias: string;
  provider: string;
  zone: string;
};

export default function KtDashboard({ accountAlias, provider, zone }: KtDashboardProps) {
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
            <p className="network-resource-page__dashboard-kpi-label">Zone</p>
            <p className="network-resource-page__dashboard-kpi-value">{zone}</p>
            <p className="network-resource-page__dashboard-kpi-meta">조회 기준 Zone</p>
          </div>
        </div>
      </section>
    </div>
  );
}
