import ClickTooltip from "../../ui/ClickTooltip";
import "./tableCells.css";

type MultiValueCellProps = {
  value: unknown;
  emptyText?: string;
  maxItemsDesktop?: number;
  maxItemsMobile?: number;
  ariaLabel?: string;
};

function splitValues(value: unknown): string[] {
  const text = String(value ?? "").trim();
  if (!text || text === "-") return [];

  return text
    .split(/<br\s*\/?>|\n|,/gi)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function formatMultiValueTooltip(value: unknown, emptyText = "-"): string {
  const values = splitValues(value);
  return values.length > 0 ? values.join("\n") : emptyText;
}

export default function MultiValueCell({
  value,
  emptyText = "-",
  maxItemsDesktop = 2,
  ariaLabel = "전체 값 보기",
}: MultiValueCellProps) {
  const values = splitValues(value);
  const visibleValues = values.slice(0, maxItemsDesktop);
  const hiddenCount = Math.max(0, values.length - maxItemsDesktop);
  const tooltipText = formatMultiValueTooltip(value, emptyText);

  return (
    <span className="table-cell-multi">
      {visibleValues.length === 0 ? (
        <span className="table-cell-multi__line">{emptyText}</span>
      ) : (
        visibleValues.map((item, index) => (
          <span
            key={`${item}-${index}`}
            className={`table-cell-multi__line${index > 0 ? " table-cell-multi__line--secondary" : ""}`}
          >
            {item}
          </span>
        ))
      )}
      {hiddenCount > 0 ? (
        <ClickTooltip
          label="보기"
          content={tooltipText}
          ariaLabel={ariaLabel}
          className="table-cell-multi__action"
          align="end"
        />
      ) : null}
    </span>
  );
}
