import "./StatusPill.css";

export type StatusPillKind = "running" | "pending" | "error" | "stopped" | "unknown";

const BUCKET_TO_KIND: Record<string, StatusPillKind> = {
  running: "running",
  pending: "pending",
  error: "error",
  stopped: "stopped",
  other: "unknown",
  unknown: "unknown",
};

/** Map a StatusBucket (from classifyStatus) or raw kind to a pill kind. */
export function toPillKind(bucket: string): StatusPillKind {
  return BUCKET_TO_KIND[bucket] ?? "unknown";
}

type StatusPillProps = {
  kind: StatusPillKind;
  label: string;
  className?: string;
};

/**
 * Unified status indicator used across the app (account cards, resource rows,
 * rollups). Replaces the previously divergent status-badge patterns.
 */
export default function StatusPill({ kind, label, className }: StatusPillProps) {
  return (
    <span className={`status-pill status-pill--${kind}${className ? ` ${className}` : ""}`}>
      <span className="status-pill__dot" aria-hidden="true" />
      {label}
    </span>
  );
}
