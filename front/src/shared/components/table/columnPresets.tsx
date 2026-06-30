import type { ReactNode } from "react";
import type { Column } from "./DataTable";
import LongTextCell from "./cells/LongTextCell";
import MultiValueCell from "./cells/MultiValueCell";
import NetworkValueCell from "./cells/NetworkValueCell";
import PreviewRevealCell from "./cells/PreviewRevealCell";
import StackedMetaCell from "./cells/StackedMetaCell";
import StatusBadge from "./cells/StatusBadge";

type TableRow = Record<string, unknown>;

type CommonPresetOptions<Row extends TableRow> = {
  width?: number | string;
  sortable?: boolean;
  align?: "left" | "center" | "right";
  headerClassName?: string;
  cellClassName?: string | ((row: Row) => string);
  emptyText?: string;
  sortValue?: (row: Row) => string | number | null | undefined;
};

type ShortTextOptions<Row extends TableRow> = CommonPresetOptions<Row> & {
  enableTooltip?: boolean;
};

type StackedMetaOptions<Row extends TableRow> = CommonPresetOptions<Row> & {
  primary: (row: Row) => ReactNode;
  secondary: (row: Row) => ReactNode;
  tooltip?: (row: Row) => string;
};

type MultiValueOptions<Row extends TableRow> = CommonPresetOptions<Row> & {
  maxItemsDesktop?: number;
  maxItemsMobile?: number;
  ariaLabel?: string;
};

type LongTextOptions<Row extends TableRow> = CommonPresetOptions<Row> & {
  desktopLength?: number;
  mobileLength?: number;
  ariaLabel?: string;
};

type PreviewRevealOptions<Row extends TableRow> = CommonPresetOptions<Row> & {
  maxWidth?: number | string;
  ariaLabel?: string;
  buttonLabel?: string;
};

type ActionOptions<Row extends TableRow> = CommonPresetOptions<Row> & {
  header: ReactNode;
  render: (row: Row) => ReactNode;
};

function toDisplayText(value: unknown, fallback = "-"): string {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

function disabledTooltip(): string {
  return "";
}

export function shortTextColumn<Row extends TableRow>(
  key: keyof Row,
  header: string,
  options: ShortTextOptions<Row> = {},
): Column<Row> {
  const {
    width,
    sortable = true,
    align,
    headerClassName,
    cellClassName,
    emptyText = "-",
    sortValue,
    enableTooltip = false,
  } = options;

  return {
    key,
    header,
    width,
    sortable,
    align,
    headerClassName,
    cellClassName,
    ellipsis: false,
    render: (row) => toDisplayText(row[key], emptyText),
    tooltip: enableTooltip ? (row) => toDisplayText(row[key], emptyText) : disabledTooltip,
    sortValue,
  };
}

export function networkValueColumn<Row extends TableRow>(
  key: keyof Row,
  header: string,
  options: CommonPresetOptions<Row> = {},
): Column<Row> {
  const {
    width,
    sortable = true,
    align,
    headerClassName,
    cellClassName,
    emptyText = "-",
    sortValue,
  } = options;

  return {
    key,
    header,
    width,
    sortable,
    align,
    headerClassName,
    cellClassName,
    ellipsis: false,
    render: (row) => <NetworkValueCell value={row[key]} emptyText={emptyText} />,
    tooltip: disabledTooltip,
    sortValue,
  };
}

export function statusBadgeColumn<Row extends TableRow>(
  key: keyof Row,
  header = "상태",
  options: CommonPresetOptions<Row> = {},
): Column<Row> {
  const {
    width,
    sortable = true,
    align,
    headerClassName,
    cellClassName,
    emptyText = "-",
    sortValue,
  } = options;

  return {
    key,
    header,
    width,
    sortable,
    align,
    headerClassName,
    cellClassName,
    ellipsis: false,
    render: (row) => <StatusBadge value={toDisplayText(row[key], emptyText)} />,
    tooltip: disabledTooltip,
    sortValue,
  };
}

export function stackedMetaColumn<Row extends TableRow>(
  key: keyof Row,
  header: string,
  options: StackedMetaOptions<Row>,
): Column<Row> {
  const {
    width,
    sortable = true,
    align,
    headerClassName,
    cellClassName,
    tooltip,
    primary,
    secondary,
    sortValue,
  } = options;

  return {
    key,
    header,
    width,
    sortable,
    align,
    headerClassName,
    cellClassName,
    ellipsis: false,
    render: (row) => <StackedMetaCell primary={primary(row)} secondary={secondary(row)} />,
    tooltip: tooltip ?? disabledTooltip,
    sortValue,
  };
}

export function multiValueColumn<Row extends TableRow>(
  key: keyof Row,
  header: string,
  options: MultiValueOptions<Row> = {},
): Column<Row> {
  const {
    width,
    sortable = true,
    align,
    headerClassName,
    cellClassName,
    emptyText = "-",
    maxItemsDesktop,
    maxItemsMobile,
    ariaLabel,
    sortValue,
  } = options;

  return {
    key,
    header,
    width,
    sortable,
    align,
    headerClassName,
    cellClassName,
    ellipsis: false,
    render: (row) => (
      <MultiValueCell
        value={row[key]}
        emptyText={emptyText}
        maxItemsDesktop={maxItemsDesktop}
        maxItemsMobile={maxItemsMobile}
        ariaLabel={ariaLabel}
      />
    ),
    tooltip: disabledTooltip,
    sortValue,
  };
}

export function longTextColumn<Row extends TableRow>(
  key: keyof Row,
  header: string,
  options: LongTextOptions<Row> = {},
): Column<Row> {
  const {
    width,
    sortable = true,
    align,
    headerClassName,
    cellClassName,
    emptyText = "-",
    desktopLength,
    mobileLength,
    ariaLabel,
    sortValue,
  } = options;

  return {
    key,
    header,
    width,
    sortable,
    align,
    headerClassName,
    cellClassName,
    ellipsis: false,
    render: (row) => (
      <LongTextCell
        value={row[key]}
        emptyText={emptyText}
        desktopLength={desktopLength}
        mobileLength={mobileLength}
        ariaLabel={ariaLabel}
      />
    ),
    tooltip: disabledTooltip,
    sortValue,
  };
}

export function previewRevealColumn<Row extends TableRow>(
  key: keyof Row,
  header: string,
  options: PreviewRevealOptions<Row> = {},
): Column<Row> {
  const {
    width,
    sortable = true,
    align,
    headerClassName,
    cellClassName,
    emptyText = "-",
    maxWidth,
    ariaLabel,
    buttonLabel,
    sortValue,
  } = options;

  return {
    key,
    header,
    width,
    sortable,
    align,
    headerClassName,
    cellClassName,
    ellipsis: false,
    render: (row) => (
      <PreviewRevealCell
        value={row[key]}
        emptyText={emptyText}
        maxWidth={maxWidth}
        ariaLabel={ariaLabel}
        buttonLabel={buttonLabel}
      />
    ),
    tooltip: disabledTooltip,
    sortValue,
  };
}

export function actionColumn<Row extends TableRow>(
  key: keyof Row,
  options: ActionOptions<Row>,
): Column<Row> {
  const {
    header,
    render,
    width,
    sortable = false,
    align = "center",
    headerClassName = "dt-header-center",
    cellClassName,
  } = options;

  return {
    key,
    header,
    width,
    sortable,
    align,
    headerClassName,
    cellClassName,
    ellipsis: false,
    render,
    tooltip: disabledTooltip,
  };
}
