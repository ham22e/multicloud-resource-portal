import { useMemo, type ReactNode } from "react";
import { aggregateStatusCounts, type StatusBucket } from "../../account-resources/accountResourcesUtils";

type FilterValue = StatusBucket | "all";

type Props = {
  rows: ReadonlyArray<Record<string, unknown>>;
  /** right-aligned context line, e.g. "prod-vpc · KR · 방금 갱신" */
  meta?: string;
  /** when provided, cells become clickable filters */
  activeFilter?: FilterValue;
  onSelect?: (value: FilterValue) => void;
};

const TONE: Record<StatusBucket, string> = {
  running: "run",
  pending: "wait",
  error: "error",
  stopped: "stopped",
  other: "unknown",
};

/**
 * At-a-glance status rollup for the active resource list — total + operational
 * state breakdown. When `onSelect` is given, each cell becomes a filter button
 * (clicking total clears the filter). Status cells are hidden for resource types
 * that don't track a per-item status.
 */
export default function ResourceStatusRollup({ rows, meta, activeFilter = "all", onSelect }: Props) {
  const c = useMemo(() => aggregateStatusCounts(rows), [rows]);
  const showStatus = c.tracked > 0;
  const interactive = Boolean(onSelect);

  function cell(value: FilterValue, n: number, label: string, tone?: StatusBucket): ReactNode {
    const isActive = activeFilter === value;
    const className = [
      "network-resource-page__rollup-cell",
      value === "all" ? "network-resource-page__rollup-cell--total" : "",
      interactive ? "is-clickable" : "",
      isActive ? "is-active" : "",
    ]
      .filter(Boolean)
      .join(" ");
    const content = (
      <>
        {tone ? (
          <span className={`network-resource-page__rollup-dot network-resource-page__rollup-dot--${TONE[tone]}`} />
        ) : null}
        <span className="network-resource-page__rollup-n">{n}</span>
        <span className="network-resource-page__rollup-l">{label}</span>
      </>
    );
    if (!interactive) {
      return <div className={className}>{content}</div>;
    }
    return (
      <button type="button" className={className} aria-pressed={isActive} onClick={() => onSelect?.(value)}>
        {content}
      </button>
    );
  }

  return (
    <div className="network-resource-page__rollup" role="status" aria-label="리소스 상태 요약">
      {cell("all", c.total, "total")}
      {showStatus ? (
        <>
          {cell("running", c.running, "running", "running")}
          {cell("pending", c.pending, "pending", "pending")}
          {cell("error", c.error, "error", "error")}
          {cell("stopped", c.stopped, "stopped", "stopped")}
          {c.other > 0 ? cell("other", c.other, "unknown", "other") : null}
        </>
      ) : null}
      <div className="network-resource-page__rollup-spacer" />
      {meta ? <div className="network-resource-page__rollup-meta">{meta}</div> : null}
    </div>
  );
}
