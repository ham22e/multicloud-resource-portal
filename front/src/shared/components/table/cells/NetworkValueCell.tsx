import "./tableCells.css";

type NetworkValueCellProps = {
  value: unknown;
  emptyText?: string;
};

export default function NetworkValueCell({ value, emptyText = "-" }: NetworkValueCellProps) {
  const text = String(value ?? "").trim() || emptyText;
  return <span className="table-cell-network">{text}</span>;
}
