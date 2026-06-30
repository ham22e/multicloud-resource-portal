export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function toText(value: unknown, fallback = "-"): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

export function pickArray(root: unknown, keys: string[]): unknown[] {
  const rec = asRecord(root);
  for (const key of keys) {
    const candidate = rec[key];
    if (Array.isArray(candidate)) return candidate;
  }
  return [];
}

