import type { KtResourceMode, KtResourceBundle } from "../types";
import { getKtTierResource } from "./tierResource";
import { getKtServerResource } from "./serverResource";
import { getKtLoadBalancerResource } from "./loadBalancerResource";
import { getKtFirewallResource } from "./firewallResource";
import { getKtPublicIpResource } from "./publicIpResource";
import { getKtVolumeResource } from "./volumeResource";
import { getKtMonitoringResource } from "./monitoringResource";

const RESOURCE_BUILDERS: Record<KtResourceMode, (payload: unknown) => KtResourceBundle> = {
  tier: getKtTierResource,
  server: (payload) => getKtServerResource(payload),
  firewall: getKtFirewallResource,
  "load-balancer": getKtLoadBalancerResource,
  ip: getKtPublicIpResource,
  volume: getKtVolumeResource,
  monitoring: getKtMonitoringResource,
};

export function getKtResourceBundle(
  mode: KtResourceMode,
  payload: unknown,
): KtResourceBundle {
  if (mode === "server") return getKtServerResource(payload);
  return RESOURCE_BUILDERS[mode](payload);
}
