import type { KtModeAction, KtResourceMode } from "./types";

export type KtNavItem = {
  key: string;
  label: string;
  mode: KtResourceMode;
  icon: string;
};

export type KtNavCategory = {
  key: string;
  title: string;
  icon: string;
  items: ReadonlyArray<KtNavItem>;
};

export const KT_RESOURCE_NAV_CATEGORIES: ReadonlyArray<KtNavCategory> = [
  {
    key: "computing",
    title: "Computing",
    icon: "dns",
    items: [
      { key: "tier", label: "Tier", mode: "tier", icon: "cloud" },
      { key: "ip", label: "IP", mode: "ip", icon: "language" },
      { key: "firewall", label: "방화벽", mode: "firewall", icon: "security" },
      { key: "server", label: "Server", mode: "server", icon: "memory" },
      { key: "volume", label: "Volume", mode: "volume", icon: "save" },
    ],
  },
  {
    key: "network",
    title: "Load Balancer",
    icon: "hub",
    items: [
      { key: "load-balancer", label: "Load Balancer", mode: "load-balancer", icon: "swap_horiz" },
    ],
  },
  {
    key: "management",
    title: "Management",
    icon: "monitoring",
    items: [
      { key: "monitoring", label: "Monitoring", mode: "monitoring", icon: "query_stats" },
    ],
  },
];

export const KT_MODE_LABELS: Record<KtResourceMode, string> = {
  tier: "Tier",
  server: "Server",
  firewall: "방화벽",
  "load-balancer": "Load Balancer",
  ip: "IP",
  volume: "Volume",
  monitoring: "Monitoring",
};

export const KT_MODE_ACTIONS: Record<KtResourceMode, KtModeAction> = {
  tier: { createEnabled: true, createLabel: "Tier 생성" },
  firewall: { createEnabled: false, createLabel: "방화벽 생성" },
  server: { createEnabled: true, createLabel: "Server 생성" },
  ip: { createEnabled: true, createLabel: "IP 생성" },
  "load-balancer": { createEnabled: true, createLabel: "Load Balancer 생성" },
  volume: { createEnabled: true, createLabel: "Volume 생성" },
  monitoring: { createEnabled: false, createLabel: "Monitoring 조회" },
};

export function isKtResourceMode(value: string | null): value is KtResourceMode {
  return value === "tier"
    || value === "server"
    || value === "firewall"
    || value === "load-balancer"
    || value === "ip"
    || value === "volume"
    || value === "monitoring";
}
