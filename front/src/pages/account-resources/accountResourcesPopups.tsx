import { toText } from "./accountResourcesUtils";
import { ResourceInfoPopup } from "./accountResourcesUtils";
import type { LoadBalancerIpPopup } from "./accountResourcesTypes";

type AccountResourcePopupLayerProps = {
  openLoadBalancerPopup: LoadBalancerIpPopup | null;
  onCloseLoadBalancerPopup: () => void;
};

function getLoadBalancerPairs(row: LoadBalancerIpPopup["row"]) {
  return [
    {
      label: "도메인",
      value: toText(row.domain, "-"),
      nowrap: true,
    },
    ...(row.ipList.length > 0
      ? row.ipList.map((ip) => ({
          label: "IP",
          value: `ip : ${ip}`,
        }))
      : [
          {
            label: "접속 IP",
            value: "등록된 접속 IP가 없습니다.",
          },
        ]),
  ];
}

export default function AccountResourcePopupLayer({
  openLoadBalancerPopup,
  onCloseLoadBalancerPopup,
}: AccountResourcePopupLayerProps) {
  if (openLoadBalancerPopup) {
    return (
      <ResourceInfoPopup
        title={openLoadBalancerPopup.row.name}
        x={openLoadBalancerPopup.x}
        y={openLoadBalancerPopup.y}
        onClose={onCloseLoadBalancerPopup}
        pairs={getLoadBalancerPairs(openLoadBalancerPopup.row)}
      />
    );
  }
  return null;
}
