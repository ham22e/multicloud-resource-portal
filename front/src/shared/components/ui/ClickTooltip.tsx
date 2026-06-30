import { useEffect, useRef, useState } from "react";
import "./ClickTooltip.css";

type ClickTooltipProps = {
  label: string;
  content: string;
  ariaLabel?: string;
  className?: string;
  align?: "start" | "end";
};

export default function ClickTooltip({
  label,
  content,
  ariaLabel,
  className,
  align = "start",
}: ClickTooltipProps) {
  const rootRef = useRef<HTMLSpanElement | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      };
  }, [open]);

  return (
    <span
      ref={rootRef}
      className={[
        "click-tooltip",
        align === "end" ? "click-tooltip--end" : "click-tooltip--start",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <button
        type="button"
        className="click-tooltip__trigger"
        aria-label={ariaLabel ?? label}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {label}
      </button>

      {open ? (
        <span className="click-tooltip__panel" role="dialog" aria-label={ariaLabel ?? label}>
          <span className="click-tooltip__header">
            <strong className="click-tooltip__title">전체 내용</strong>
            <span className="click-tooltip__actions">
              <button
                type="button"
                className="click-tooltip__action"
                onClick={() => {
                  setOpen(false);
                }}
              >
                닫기
              </button>
            </span>
          </span>
          <span className="click-tooltip__body">{content}</span>
        </span>
      ) : null}
    </span>
  );
}
