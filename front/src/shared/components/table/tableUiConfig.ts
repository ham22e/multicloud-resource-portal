export const TABLE_MOBILE_BREAKPOINT = 820;

export const TABLE_TOOLTIP_MODE = "overflow-only" as const;

export const NCP_RESOURCE_TABLE_MIN_WIDTH = {
  vpc: 760,
  subnet: 760,
  nacl: 760,
  acg: 820,
  "acg-rule": 900,
  "public-ip": 780,
  storage: 900,
  nas: 820,
  "object-storage": 760,
  "load-balancer": 980,
  "target-group": 980,
  server: 1080,
  cdb: 920,
  "cloud-insight": 1080,
  cm: 980,
  subaccount: 1180,
  nks: 1080,
  natgw: 920,
} as const;

export const KT_RESOURCE_TABLE_MIN_WIDTH = {
  tier: 760,
  server: 760,
  firewall: 1280,
  "load-balancer": 960,
  ip: 980,
  volume: 980,
  monitoring: 980,
} as const;
