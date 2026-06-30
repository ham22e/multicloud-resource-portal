import "./tableCells.css";

type StackedMetaCellProps = {
  primary: unknown;
  secondary: unknown;
};

function toDisplayText(value: unknown, fallback = "-"): string {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

export default function StackedMetaCell({ primary, secondary }: StackedMetaCellProps) {
  return (
    <span className="table-cell-stack">
      <span className="table-cell-stack__primary">{toDisplayText(primary)}</span>
      <span className="table-cell-stack__secondary">{toDisplayText(secondary)}</span>
    </span>
  );
}
