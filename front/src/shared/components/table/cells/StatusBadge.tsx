import "./tableCells.css";
import { getStatusKind } from "./statusUtils";

type StatusBadgeProps = {
  value: unknown;
};

export default function StatusBadge({ value }: StatusBadgeProps) {
  const text = String(value ?? "-").trim() || "-";
  const kind = getStatusKind(text);

  return (
    <span className={`table-cell-status table-cell-status--${kind}`}>
      <span className="table-cell-status__dot" aria-hidden />
      <span>{text}</span>
    </span>
  );
}
