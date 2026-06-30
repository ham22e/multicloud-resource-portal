import React, { useMemo, useState } from "react";
import "./table.css";

export type SortDir = "asc" | "desc";
export type SortState<T> = { key: keyof T; dir: SortDir } | null;
export type CellOverflowMode = "ellipsis" | "wrap" | "scroll" | "clamp-2";

export type Column<T extends Record<string, any>> = {
  key: keyof T;
  header: React.ReactNode;
  width?: number | string;
  align?: "left" | "center" | "right";
  headerClassName?: string;
  cellClassName?: string | ((row: T) => string);
  sortable?: boolean;
  // 표시용 렌더(없으면 row[key] 그대로)
  render?: (row: T) => React.ReactNode;
  // 정렬값(없으면 row[key] 사용)
  sortValue?: (row: T) => string | number | null | undefined;
  // tooltip 텍스트(없으면 셀 텍스트 기반)
  tooltip?: (row: T) => string;
  // 셀에 ellipsis 적용 여부 (기본 true)
  ellipsis?: boolean;
  // 셀 overflow 표시 방식 (기본 ellipsis)
  cellOverflow?: CellOverflowMode;
};

type Props<T extends Record<string, any>> = {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T, idx: number) => string;
  tableLayout?: "fixed" | "auto";
  mobileMinWidth?: number | string;
  initialSort?: SortState<T>;
  onRowClick?: (row: T, idx: number, event: React.MouseEvent<HTMLTableRowElement>) => void;
  rowClassName?: (row: T, idx: number) => string;
  rowTitle?: (row: T, idx: number) => string;
  hideCellTooltips?: boolean;
  expandedRow?: (row: T, idx: number) => React.ReactNode | null;
  emptyText?: React.ReactNode;
  sort?: SortState<T>;
  onSortChange?: (next: SortState<T>) => void;
  density?: "compact" | "comfortable";
  tooltipColumns?: Array<keyof T>;
  tooltipMode?: "all" | "overflow-only";
};

type TooltipState = {
  text: string;
  x: number;
  y: number;
};

function getTooltipMeasureTarget(cell: HTMLTableCellElement): HTMLElement {
  return cell.querySelector<HTMLElement>(".dt-cell-content") ?? cell;
}

function cycleSort<T extends Record<string, any>>(prev: SortState<T>, key: keyof T): SortState<T> {
  if (!prev || prev.key !== key) return { key, dir: "asc" };
  if (prev.dir === "asc") return { key, dir: "desc" };
  return null; // 해제
}

function defaultCompare(a: any, b: any) {
  // 숫자 우선 비교
  const na = typeof a === "number" ? a : Number(a);
  const nb = typeof b === "number" ? b : Number(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;

  // 문자열 비교
  return String(a ?? "").localeCompare(String(b ?? ""));
}

export default function DataTable<T extends Record<string, any>>(props: Props<T>) {
  const {
    rows,
    columns,
    rowKey,
    tableLayout = "fixed",
    mobileMinWidth,
    initialSort = null,
    onRowClick,
    rowClassName,
    rowTitle,
    hideCellTooltips = false,
    emptyText = "데이터가 없습니다.",
    density = "comfortable",
  } = props;
  const [innerSort, setInnerSort] = useState<SortState<T>>(initialSort);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const tooltipColumns = props.tooltipColumns ?? null;
  const tooltipMode = props.tooltipMode ?? "overflow-only";
  const tooltipColumnSet = tooltipColumns
    ? new Set<keyof T>(tooltipColumns)
    : null;
  const mobileMinWidthValue =
    typeof mobileMinWidth === "number" ? `${mobileMinWidth}px` : mobileMinWidth;

  // 외부 제어(props.sort)가 있으면 그걸 쓰고, 없으면 내부 상태 사용
  const sort = props.sort ?? innerSort;

  // 외부에서 onSortChange를 주면 그걸 호출, 없으면 내부 상태 업데이트
  const setSort = props.onSortChange ?? setInnerSort;



  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    const dir = sort.dir === "asc" ? 1 : -1;

    const getVal =
      col?.sortValue ??
      ((r: T) => {
        const v = r[sort.key];
        return v as any;
      });

    // 원본 보호 + 안정 정렬용 index
    const withIdx = rows.map((r, i) => ({ r, i }));
    withIdx.sort((x, y) => {
      const av = getVal(x.r);
      const bv = getVal(y.r);
      const cmp = defaultCompare(av, bv);
      return cmp === 0 ? x.i - y.i : cmp * dir;
    });
    return withIdx.map((x) => x.r);
  }, [rows, sort, columns]);

  function onCellMouseEnter(
    event: React.MouseEvent<HTMLTableCellElement>,
    nextText: string,
    options?: { forceShow?: boolean },
  ) {
    const cell = event.currentTarget;
    const target = getTooltipMeasureTarget(cell);
    const canShow =
      options?.forceShow || tooltipMode !== "overflow-only" || target.scrollWidth > target.clientWidth;
    if (!canShow) {
      setTooltip(null);
      return;
    }

    const text = nextText.trim();
    if (!text) {
      setTooltip(null);
      return;
    }

    const rect = cell.getBoundingClientRect();
    const tooltipY = rect.top - 10;
    const tooltipX = rect.left + rect.width / 2;
    setTooltip({
      text,
      x: tooltipX,
      y: tooltipY,
    });
  }

  function onCellMouseMove(
    event: React.MouseEvent<HTMLTableCellElement>,
    nextText: string,
    options?: { forceShow?: boolean },
  ) {
    const cell = event.currentTarget;
    const target = getTooltipMeasureTarget(cell);
    const canShow =
      options?.forceShow || tooltipMode !== "overflow-only" || target.scrollWidth > target.clientWidth;
    if (!canShow) {
      setTooltip(null);
      return;
    }

    if (!nextText.trim() || !tooltip) return;

    const rect = cell.getBoundingClientRect();
    const tooltipY = rect.top - 10;
    const tooltipX = rect.left + rect.width / 2;
    setTooltip({
      text: nextText,
      x: tooltipX,
      y: tooltipY,
    });
  }

  function onCellMouseLeave() {
    setTooltip(null);
  }

  return (
    <div
      className="dt-wrap"
      style={
        mobileMinWidthValue
          ? ({ ["--dt-mobile-min-width" as string]: mobileMinWidthValue } as React.CSSProperties)
          : undefined
      }
    >
      {tooltip ? (
        <div
          className="dt-tooltip"
          style={{
            left: `${tooltip.x}px`,
            top: `${tooltip.y}px`,
          }}
          role="tooltip"
        >
          {tooltip.text}
        </div>
      ) : null}
      <table className={`dt dt--${density}`} style={{ tableLayout }}>
        <colgroup>
          {columns.map((c) => {
            const widthValue =
              typeof c.width === "number" ? `${c.width}px` : c.width;
            return (
              <col
                key={String(c.key)}
                style={
                  widthValue && tableLayout === "fixed"
                    ? {
                        width: widthValue,
                        minWidth: widthValue,
                        maxWidth: widthValue,
                      }
                    : (widthValue ? { width: widthValue } : undefined)
                }
              />
            );
          })}
        </colgroup>
        <thead>
          <tr>
            {columns.map((c) => {
              const isSorted = sort?.key === c.key;
              const indicator = !c.sortable ? "" : !isSorted ? "↕" : sort?.dir === "asc" ? "↑" : "↓";

              return (
                <th
                  key={String(c.key)}
                  style={{ width: c.width }}
                  className={[
                    c.sortable ? "dt-sortable" : "",
                    c.align ? `dt-${c.align}` : "dt-left",
                    c.headerClassName ?? "",
                    isSorted ? "dt-sorted" : "",
                  ].join(" ")}
                  onClick={
                    c.sortable
                      ? () => {
                        const next = cycleSort(sort, c.key);
                        setSort(next);
                      }
                      : undefined
                  }

                  role={c.sortable ? "button" : undefined}
                  tabIndex={c.sortable ? 0 : undefined}
                  onKeyDown={
                    c.sortable
                      ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          const next = cycleSort(sort, c.key);
                          setSort(next);
                        }
                      }
                      : undefined
                  }

                >
                  <span className="dt-th">
                    <span>{c.header}</span>
                    {c.sortable && <span className="dt-ind">{indicator}</span>}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>

        <tbody>
          {sorted.length === 0 ? (
            <tr>
              <td className="dt-empty" colSpan={columns.length}>
                {emptyText}
              </td>
            </tr>
          ) : (
            sorted.map((row, idx) => {
              const rowExpandedNode = props.expandedRow?.(row, idx);
              const rowClassNameValue = [onRowClick ? "dt-row-click" : "", rowClassName?.(row, idx)]
                .filter(Boolean)
                .join(" ");
              const rowTitleValue = !hideCellTooltips && rowTitle ? rowTitle(row, idx) : undefined;

              return (
                <React.Fragment key={rowKey(row, idx)}>
                  <tr
                    className={rowClassNameValue}
                    onClick={onRowClick ? (event) => onRowClick(row, idx, event) : undefined}
                    title={rowTitleValue}
                  >
                    {columns.map((c) => {
                      const raw = row[c.key];
                      const content = c.render ? c.render(row) : (raw ?? "") as any;
                      const cellClassNameValue =
                        typeof c.cellClassName === "function" ? c.cellClassName(row) : c.cellClassName;

                      // tooltip 기본값: 텍스트로 변환 가능한 경우만
                      const tip =
                        c.tooltip?.(row) ??
                        (typeof raw === "string" || typeof raw === "number" ? String(raw) : "");
                      const tooltipAllowed = !tooltipColumnSet ? true : tooltipColumnSet.has(c.key);
                      const hasTooltip = tooltipAllowed && !!tip;
                      const overflowMode = c.cellOverflow ?? (c.ellipsis === false ? undefined : "ellipsis");
                      const isTooltipOverflowCell =
                        overflowMode === "ellipsis" || overflowMode === "clamp-2";
                      const hasExplicitTooltip = typeof c.tooltip === "function";
                      const shouldHandleTooltip =
                        !hideCellTooltips &&
                        hasTooltip &&
                        (tooltipMode !== "overflow-only" || isTooltipOverflowCell || hasExplicitTooltip);

                      const useEllipsis = overflowMode === "ellipsis";

                      return (
                        <td
                          key={String(c.key)}
                          className={[
                            c.align ? `dt-${c.align}` : "dt-left",
                            useEllipsis ? "dt-ellipsis" : "",
                            cellClassNameValue,
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          onMouseEnter={(event) => {
                            if (!shouldHandleTooltip) return;
                            onCellMouseEnter(event, tip, { forceShow: hasExplicitTooltip });
                          }}
                          onMouseMove={(event) => {
                            if (!shouldHandleTooltip) return;
                            onCellMouseMove(event, tip, { forceShow: hasExplicitTooltip });
                          }}
                          onMouseLeave={onCellMouseLeave}
                        >
                          <div
                            className={[
                              "dt-cell-content",
                              overflowMode ? `dt-cell-${overflowMode}` : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                          >
                            {content}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                  {rowExpandedNode ? (
                    <tr className="dt-expanded-row">
                      <td colSpan={columns.length}>{rowExpandedNode}</td>
                    </tr>
                  ) : null}
                </React.Fragment>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
