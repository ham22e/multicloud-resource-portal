import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import "./CustomSelect.css";

export type CustomSelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

type Props = {
  value: string;
  options: ReadonlyArray<CustomSelectOption>;
  onChange: (value: string) => void;
  ariaLabel: string;
  size?: "xs" | "sm" | "md";
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  emptyLabel?: string;
  menuMinWidth?: number | string;
  wrapOptionLabel?: boolean;
};

type MenuPosition = {
  top: number;
  left: number;
  width: number;
};

function hasMeaningfulMenuPosition(current: MenuPosition | null, next: MenuPosition) {
  if (!current) return false;
  return (
    Math.abs(current.top - next.top) < 1 &&
    Math.abs(current.left - next.left) < 1 &&
    Math.abs(current.width - next.width) < 1
  );
}

function isInteractiveTarget(target: EventTarget | null, root: HTMLElement | null, menu: HTMLElement | null): boolean {
  if (!(target instanceof Node)) return false;
  return Boolean(root?.contains(target) || menu?.contains(target));
}

export default function CustomSelect({
  value,
  options,
  onChange,
  ariaLabel,
  size = "md",
  disabled = false,
  className,
  placeholder = "선택",
  emptyLabel = "선택 가능한 항목이 없습니다.",
  menuMinWidth,
  wrapOptionLabel = false,
}: Props) {
  const triggerId = useId();
  const listboxId = `${triggerId}-listbox`;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null);

  const enabledOptions = useMemo(
    () => options.filter((option) => !option.disabled),
    [options],
  );
  const selectedOption = value ? options.find((option) => option.value === value) ?? null : null;
  const displayLabel = selectedOption?.label ?? (value ? value : placeholder);

  function updateMenuPosition() {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const measuredHeight = menuRef.current?.getBoundingClientRect().height;
    const measuredWidth = menuRef.current?.getBoundingClientRect().width;
    const estimatedHeight = Math.min(Math.max(options.length, 1) * 48 + 16, 320);
    const menuHeight = measuredHeight && measuredHeight > 0 ? measuredHeight : estimatedHeight;
    const desiredWidth =
      typeof menuMinWidth === "number"
        ? Math.max(rect.width, menuMinWidth)
        : measuredWidth && measuredWidth > 0
          ? Math.max(rect.width, measuredWidth)
          : rect.width;
    const canOpenUpward = window.innerHeight - rect.bottom < menuHeight + 12 && rect.top > menuHeight + 12;
    const top = canOpenUpward ? rect.top - menuHeight - 8 : rect.bottom + 8;
    const left = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - desiredWidth - 8),
    );
    const nextPosition = {
      top: Math.max(8, top),
      left,
      width:
        typeof menuMinWidth === "number"
          ? Math.max(rect.width, menuMinWidth)
          : rect.width,
    };
    setMenuPosition((current) => (hasMeaningfulMenuPosition(current, nextPosition) ? current : nextPosition));
  }

  function closeMenu() {
    setOpen(false);
  }

  function toggleMenu() {
    if (disabled || options.length === 0) return;
    setOpen((prev) => !prev);
  }

  function commit(valueToSelect: string) {
    onChange(valueToSelect);
    setOpen(false);
  }

  function focusSelectedOrFirst() {
    const selectedIndex = options.findIndex((option) => option.value === value && !option.disabled);
    const menu = menuRef.current;
    if (!menu) return;
    const candidates = Array.from(menu.querySelectorAll<HTMLButtonElement>("[data-option-index]"));
    const target = candidates[selectedIndex >= 0 ? selectedIndex : 0];
    target?.focus();
  }

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();
    const frame = window.requestAnimationFrame(() => {
      updateMenuPosition();
      focusSelectedOrFirst();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, value, options]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (isInteractiveTarget(event.target, rootRef.current, menuRef.current)) return;
      closeMenu();
    };

    const handleReposition = () => updateMenuPosition();

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, options.length]);

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled || enabledOptions.length === 0) return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
      }
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleMenu();
      return;
    }

    if (event.key === "Escape") {
      closeMenu();
    }
  }

  function onOptionKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu();
      triggerRef.current?.focus();
      return;
    }

    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

    event.preventDefault();
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const menu = menuRef.current;
    if (!menu) return;
    const candidates = Array.from(menu.querySelectorAll<HTMLButtonElement>("[data-option-index]"));
    const nextIndex = (index + direction + candidates.length) % candidates.length;
    candidates[nextIndex]?.focus();
  }

  const menu =
    open && menuPosition
      ? createPortal(
          <div
            ref={menuRef}
            className={`custom-select__menu custom-select__menu--${size}${wrapOptionLabel ? " custom-select__menu--wrap" : ""}`}
            role="listbox"
            id={listboxId}
            aria-labelledby={triggerId}
            style={{
              top: `${menuPosition.top}px`,
              left: `${menuPosition.left}px`,
              width: typeof menuMinWidth === "string" ? `max(${menuPosition.width}px, ${menuMinWidth})` : `${menuPosition.width}px`,
              minWidth: typeof menuMinWidth === "number" ? `${menuMinWidth}px` : menuMinWidth,
            }}
          >
            {options.length === 0 ? (
              <div className="custom-select__option" aria-disabled="true">
                <span className="custom-select__option-check" aria-hidden />
                <span className="custom-select__option-label">{emptyLabel}</span>
              </div>
            ) : (
              options.map((option, index) => {
                const selected = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    disabled={option.disabled}
                    className={`custom-select__option${selected ? " is-selected" : ""}`}
                    data-option-index={index}
                    onClick={() => commit(option.value)}
                    onKeyDown={(event) => onOptionKeyDown(event, index)}
                  >
                    <span className="custom-select__option-check" aria-hidden>{selected ? "✓" : ""}</span>
                    <span className="custom-select__option-label">{option.label}</span>
                  </button>
                );
              })
            )}
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <div className="custom-select" ref={rootRef}>
        <button
          ref={triggerRef}
          id={triggerId}
          type="button"
          className={[`custom-select__trigger`, `custom-select__trigger--${size}`, className].filter(Boolean).join(" ")}
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          disabled={disabled}
          onClick={toggleMenu}
          onKeyDown={onTriggerKeyDown}
        >
          <span className="custom-select__value">{displayLabel}</span>
        </button>
      </div>
      {menu}
    </>
  );
}
