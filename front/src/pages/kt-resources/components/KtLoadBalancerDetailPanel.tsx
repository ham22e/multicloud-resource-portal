import { useQuery } from "@tanstack/react-query";
import Button from "../../../shared/components/ui/Button";
import { listKtLoadBalancerServers } from "../api";

type KtLoadBalancerDetailPanelProps = {
  loadBalancerId: string;
};

export default function KtLoadBalancerDetailPanel({ loadBalancerId }: KtLoadBalancerDetailPanelProps) {
  const detailQuery = useQuery({
    queryKey: ["kt", "load-balancer", "servers", loadBalancerId],
    queryFn: () => listKtLoadBalancerServers(loadBalancerId),
    enabled: loadBalancerId.trim().length > 0,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  if (detailQuery.isLoading) {
    return (
      <div className="kt-load-balancer-detail">
        <div className="kt-load-balancer-detail__header">
          <strong className="kt-load-balancer-detail__title">연결 상세</strong>
        </div>
        <p className="kt-load-balancer-detail__status">연결 상세 조회 중...</p>
      </div>
    );
  }

  if (detailQuery.isError) {
    return (
      <div className="kt-load-balancer-detail">
        <div className="kt-load-balancer-detail__header">
          <strong className="kt-load-balancer-detail__title">연결 상세</strong>
        </div>
        <div className="kt-load-balancer-detail__status kt-load-balancer-detail__status--error">
          <span>연결 상세 조회 실패</span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              void detailQuery.refetch();
            }}
          >
            다시 시도
          </Button>
        </div>
      </div>
    );
  }

  const detail = detailQuery.data;
  const connectedServers = detail?.connectedServers ?? [];
  const publicPorts = detail?.publicPorts ?? [];
  const rawServerInfo = detail?.rawServerInfo ?? [];
  const detailRows =
    rawServerInfo.length > 0
      ? rawServerInfo.map((item, index) => ({
          id: `${item.vmId}-${item.port}-${index}`,
          server: connectedServers[index] ?? item.vmId ?? "-",
          port: publicPorts[index] ?? item.port ?? "-",
        }))
      : connectedServers.map((server, index) => ({
          id: `${server}-${publicPorts[index] ?? "-"}-${index}`,
          server,
          port: publicPorts[index] ?? "-",
        }));
  const hasDetail = detailRows.length > 0;

  return (
    <div className="kt-load-balancer-detail">
      <div className="kt-load-balancer-detail__header">
        <strong className="kt-load-balancer-detail__title">연결 상세</strong>
        <span className="kt-load-balancer-detail__meta">LB ID: {detail?.loadBalancerId ?? loadBalancerId}</span>
      </div>
      {hasDetail ? (
        <section className="kt-load-balancer-detail__list-wrap">
          <div className="kt-load-balancer-detail__list-header" role="presentation">
            <span className="kt-load-balancer-detail__list-header-server">서버명</span>
            <span className="kt-load-balancer-detail__list-header-port">Port</span>
          </div>
          <div className="kt-load-balancer-detail__list" role="list" aria-label="Load Balancer 연결 상세 목록">
            {detailRows.map((item) => (
              <div key={item.id} className="kt-load-balancer-detail__list-row" role="listitem">
                <span className="kt-load-balancer-detail__list-server">{item.server}</span>
                <span className="kt-load-balancer-detail__list-port">{item.port}</span>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <p className="kt-load-balancer-detail__status">연결된 서버 없음</p>
      )}
    </div>
  );
}
