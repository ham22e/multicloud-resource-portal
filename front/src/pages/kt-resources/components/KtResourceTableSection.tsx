import type { SortState } from "../../../shared/components/table/DataTable";
import DataTable from "../../../shared/components/table/DataTable";
import {
  KT_RESOURCE_TABLE_MIN_WIDTH,
  TABLE_TOOLTIP_MODE,
} from "../../../shared/components/table/tableUiConfig";
import Button from "../../../shared/components/ui/Button";
import CustomSelect from "../../../shared/components/ui/CustomSelect";
import type { KtResourceMode, KtRow } from "../types";
import { KT_MODE_LABELS } from "../config";

type SearchScopeOption = {
  value: string;
  label: string;
};

type KtResourceTableSectionProps = {
  columns: Parameters<typeof DataTable<KtRow>>[0]["columns"];
  emptyMessage: string;
  isLoading: boolean;
  mode: KtResourceMode;
  rows: KtRow[];
  searchScope: string;
  searchScopeOptions: SearchScopeOption[];
  sort: SortState<KtRow>;
  tablePage: number;
  tablePageSize: 10 | 30 | 50 | "all";
  tableSearch: string;
  totalPages: number;
  totalRows: number;
  onChangePage: (page: number | ((prev: number) => number)) => void;
  onChangePageSize: (value: 10 | 30 | 50 | "all") => void;
  onChangeSearchScope: (value: string) => void;
  onChangeSort: (value: SortState<KtRow>) => void;
  onChangeTableSearch: (value: string) => void;
  onRowClick?: Parameters<typeof DataTable<KtRow>>[0]["onRowClick"];
  rowClassName?: Parameters<typeof DataTable<KtRow>>[0]["rowClassName"];
  expandedRow?: Parameters<typeof DataTable<KtRow>>[0]["expandedRow"];
};

export default function KtResourceTableSection({
  columns,
  emptyMessage,
  isLoading,
  mode,
  rows,
  searchScope,
  searchScopeOptions,
  sort,
  tablePage,
  tablePageSize,
  tableSearch,
  totalPages,
  totalRows,
  onChangePage,
  onChangePageSize,
  onChangeSearchScope,
  onChangeSort,
  onChangeTableSearch,
  onRowClick,
  rowClassName,
  expandedRow,
}: KtResourceTableSectionProps) {
  const rowsPerPage = tablePageSize === "all" ? Math.max(1, totalRows) : tablePageSize;

  return (
    <section className="network-resource-page__list network-resource-page__list--navigation">
      <section className="network-resource-page__searchbar">
        <div className="resource-page__control">
          <CustomSelect
            size="sm"
            className="resource-page__select"
            ariaLabel="검색 범위"
            value={searchScope}
            options={searchScopeOptions}
            onChange={onChangeSearchScope}
          />
        </div>
        <div className="resource-page__control">
          <input
            aria-label="검색어"
            placeholder={`검색 (${KT_MODE_LABELS[mode]})`}
            value={tableSearch}
            onChange={(event) => onChangeTableSearch(event.target.value)}
          />
        </div>
      </section>
      <div className="network-resource-page__table-wrap">
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(row) => row.id}
          tableLayout="auto"
          mobileMinWidth={KT_RESOURCE_TABLE_MIN_WIDTH[mode as keyof typeof KT_RESOURCE_TABLE_MIN_WIDTH]}
          emptyText={isLoading ? "조회중..." : emptyMessage}
          density="compact"
          sort={sort}
          onSortChange={onChangeSort}
          tooltipMode={TABLE_TOOLTIP_MODE}
          hideCellTooltips
          onRowClick={onRowClick}
          rowClassName={rowClassName}
          expandedRow={expandedRow}
        />
        <div className="network-resource-page__pagination">
          <div className="resource-page__control">
            <CustomSelect
              size="sm"
              className="resource-page__select network-resource-page__pagination-size"
              ariaLabel="페이지당 행 수"
              value={String(tablePageSize)}
              options={[
                { value: "10", label: "10개" },
                { value: "30", label: "30개" },
                { value: "50", label: "50개" },
                { value: "all", label: "전체" },
              ]}
              onChange={(value) => onChangePageSize(value === "all" ? "all" : Number(value) as 10 | 30 | 50)}
            />
          </div>
          <span className="network-resource-page__pagination-meta">
            {tablePageSize === "all"
              ? `${totalRows}개`
              : totalRows === 0
                ? "0개"
                : `${Math.min((tablePage - 1) * rowsPerPage + 1, totalRows)}-${Math.min(tablePage * rowsPerPage, totalRows)} / ${totalRows}개`}
          </span>
          <div className="network-resource-page__pagination-actions">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onChangePage((prev) => Math.max(1, prev - 1))}
              disabled={tablePage <= 1}
            >
              이전
            </Button>
            <span className="network-resource-page__pagination-meta">
              {tablePage} / {totalPages}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onChangePage((prev) => Math.min(totalPages, prev + 1))}
              disabled={tablePage >= totalPages}
            >
              다음
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
