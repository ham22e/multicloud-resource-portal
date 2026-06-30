export type KtResourceMode =
  | "tier"
  | "server"
  | "firewall"
  | "load-balancer"
  | "ip"
  | "volume"
  | "monitoring";

export type KtRow = Record<string, string | number | boolean | null | undefined> & {
  id: string;
};

export type KtResourceBundle = {
  title: string;
  rows: KtRow[];
  emptyMessage: string;
};

export type KtModeAction = {
  createEnabled: boolean;
  createLabel: string;
  auxiliaryLabel?: string;
};
