export type FirewallRule = {
  id: string;
  name: string;
  direction: "IN" | "OUT";
  protocol: string;
  port: string;
  description: string;
};

export type ListParams = {
  q?: string;
  page?: number;
  size?: number;
  sortKey?: string;
  sortDir?: "asc" | "desc";
};

export type ListResponse<T> = {
  items: T[];
  total: number;
};
