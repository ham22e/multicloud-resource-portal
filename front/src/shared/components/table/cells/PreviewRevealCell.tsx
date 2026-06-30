import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import ClickTooltip from "../../ui/ClickTooltip";
import "./tableCells.css";

type PreviewRevealCellProps = {
  value: unknown;
  emptyText?: string;
  maxWidth?: number | string;
  ariaLabel?: string;
  buttonLabel?: string;
};

function toCellText(value: unknown, emptyText: string): string {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : emptyText;
}

function toMaxWidthStyle(maxWidth?: number | string): CSSProperties | undefined {
  if (!maxWidth) return undefined;
  return {
    maxWidth: typeof maxWidth === "number" ? `${maxWidth}px` : maxWidth,
  };
}

export default function PreviewRevealCell({
  value,
  emptyText = "-",
  maxWidth,
  ariaLabel = "전체 값 보기",
  buttonLabel = "보기",
}: PreviewRevealCellProps) {
  const textRef = useRef<HTMLSpanElement | null>(null);
  const [overflowed, setOverflowed] = useState(false);
  const text = toCellText(value, emptyText);
  const wrapperStyle = toMaxWidthStyle(maxWidth);

  useEffect(() => {
    const target = textRef.current;
    if (!target) return undefined;

    const measure = () => {
      setOverflowed(target.scrollWidth > target.clientWidth + 1);
    };

    measure();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => {
        measure();
      });
      observer.observe(target);
      return () => {
        observer.disconnect();
      };
    }

    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
    };
  }, [text, maxWidth]);

  return (
    <span className="table-cell-preview" style={wrapperStyle}>
      <span ref={textRef} className="table-cell-preview__text">
        {text}
      </span>
      {overflowed ? (
        <ClickTooltip
          label={buttonLabel}
          content={text}
          ariaLabel={ariaLabel}
          className="table-cell-preview__action"
          align="end"
        />
      ) : null}
    </span>
  );
}
