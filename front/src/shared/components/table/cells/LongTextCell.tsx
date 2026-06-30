import ClickTooltip from "../../ui/ClickTooltip";
import "./tableCells.css";

type LongTextCellProps = {
  value: unknown;
  emptyText?: string;
  desktopLength?: number;
  mobileLength?: number;
  ariaLabel?: string;
};

function truncateText(value: string, maxLength: number) {
  if (value.length <= maxLength) {
    return { text: value, truncated: false };
  }

  return {
    text: value.slice(0, maxLength).trim(),
    truncated: true,
  };
}

export default function LongTextCell({
  value,
  emptyText = "-",
  desktopLength = 36,
  mobileLength = 18,
  ariaLabel = "전체 내용 보기",
}: LongTextCellProps) {
  const fullText = String(value ?? "").trim() || emptyText;
  const desktop = truncateText(fullText, desktopLength);
  const mobile = truncateText(fullText, mobileLength);

  return (
    <span className="table-cell-long">
      <span className="table-cell-long__desktop">
        <span>{desktop.text}</span>
        {desktop.truncated ? <ClickTooltip label="더보기" content={fullText} ariaLabel={ariaLabel} align="end" /> : null}
      </span>
      <span className="table-cell-long__mobile">
        <span>{mobile.text}</span>
        {mobile.truncated ? <ClickTooltip label="더보기" content={fullText} ariaLabel={ariaLabel} align="end" /> : null}
      </span>
    </span>
  );
}
