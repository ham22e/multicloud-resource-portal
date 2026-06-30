import { useEffect, useMemo, useState } from "react";
import Button from "../../../shared/components/ui/Button";

type MonitoringServerOption = {
  id: string;
  name: string;
  zone: string;
  ip: string;
};

type KtMonitoringServerSelectModalProps = {
  open: boolean;
  options: MonitoringServerOption[];
  selectedNames: string[];
  isLoading: boolean;
  onApply: (names: string[]) => void;
  onClose: () => void;
};

const PAGE_SIZE = 10;

export default function KtMonitoringServerSelectModal({
  open,
  options,
  selectedNames,
  isLoading,
  onApply,
  onClose,
}: KtMonitoringServerSelectModalProps) {
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [draftSelectedNames, setDraftSelectedNames] = useState<string[]>(selectedNames);

  useEffect(() => {
    if (!open) return;
    setDraftSelectedNames(selectedNames);
    setKeyword("");
    setPage(1);
  }, [open, selectedNames]);

  const filteredOptions = useMemo(() => {
    const normalizedKeyword = keyword.trim().toLowerCase();
    return normalizedKeyword
      ? options.filter(
          (option) =>
            option.name.toLowerCase().includes(normalizedKeyword) ||
            option.ip.toLowerCase().includes(normalizedKeyword),
        )
      : options;
  }, [keyword, options]);

  const totalPages = Math.max(1, Math.ceil(filteredOptions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedOptions = filteredOptions.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const selectedOptionMap = useMemo(
    () => new Map(options.map((option) => [option.name, option])),
    [options],
  );

  const selectedOptions = draftSelectedNames
    .map((name) => selectedOptionMap.get(name))
    .filter((option): option is MonitoringServerOption => Boolean(option));
  const currentPageNames = pagedOptions.map((option) => option.name);
  const allCurrentPageChecked =
    currentPageNames.length > 0 && currentPageNames.every((name) => draftSelectedNames.includes(name));
  const someCurrentPageChecked =
    currentPageNames.some((name) => draftSelectedNames.includes(name)) && !allCurrentPageChecked;

  function toggleName(name: string) {
    setDraftSelectedNames((prev) => {
      const exists = prev.includes(name);
      if (exists) {
        return prev.filter((item) => item !== name);
      }
      return [...prev, name];
    });
  }

  function toggleCurrentPageAll(checked: boolean) {
    setDraftSelectedNames((prev) => {
      if (checked) {
        const merged = new Set([...prev, ...currentPageNames]);
        return Array.from(merged);
      }
      return prev.filter((name) => !currentPageNames.includes(name));
    });
  }

  if (!open) return null;

  return (
    <div className="network-resource-page__modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="network-resource-page__modal network-resource-page__monitoring-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="kt-monitoring-server-select-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="network-resource-page__modal-header">
          <div>
            <p className="network-resource-page__modal-eyebrow">Monitoring</p>
            <h2 id="kt-monitoring-server-select-title" className="network-resource-page__modal-title">
              서버 선택
            </h2>
          </div>
          <button
            type="button"
            className="network-resource-page__modal-close"
            onClick={onClose}
            aria-label="서버 선택 모달 닫기"
          >
            ×
          </button>
        </div>

        <div className="network-resource-page__monitoring-modal-controls">
          <label className="resource-page__control">
            <span>서버 검색</span>
            <input
              value={keyword}
              onChange={(event) => {
                setKeyword(event.target.value);
                setPage(1);
              }}
              placeholder="서버명 또는 IP를 검색하세요"
            />
          </label>
          <p className="network-resource-page__monitoring-modal-count">총 {filteredOptions.length}건</p>
        </div>

        <div className="network-resource-page__monitoring-modal-body">
          <div className="network-resource-page__monitoring-modal-list">
            <div className="network-resource-page__monitoring-panel-header">
              <p className="network-resource-page__monitoring-panel-title">서버 목록</p>
              <span className="network-resource-page__monitoring-panel-count">{filteredOptions.length}건</span>
            </div>
            <div className="network-resource-page__monitoring-table">
              <div className="network-resource-page__monitoring-table-head">
                <input
                  type="checkbox"
                  aria-label="현재 페이지 서버 전체 선택"
                  checked={allCurrentPageChecked}
                  ref={(element) => {
                    if (element) {
                      element.indeterminate = someCurrentPageChecked;
                    }
                  }}
                  onChange={(event) => toggleCurrentPageAll(event.target.checked)}
                />
                <span>서버명</span>
                <span>IP</span>
                <span>Zone</span>
              </div>
              <div className="network-resource-page__monitoring-table-body">
                {isLoading ? (
                  <p className="network-resource-page__monitoring-selection-hint">서버 목록 조회중...</p>
                ) : pagedOptions.length === 0 ? (
                  <p className="network-resource-page__monitoring-selection-hint">
                    {keyword.trim() ? "검색 결과가 없습니다." : "표시할 서버가 없습니다."}
                  </p>
                ) : (
                  pagedOptions.map((option) => {
                    const checked = draftSelectedNames.includes(option.name);

                    return (
                      <label
                        key={option.id}
                        className={
                          checked
                            ? "network-resource-page__monitoring-table-row network-resource-page__monitoring-table-row--selected"
                            : "network-resource-page__monitoring-table-row"
                        }
                      >
                        <input type="checkbox" checked={checked} onChange={() => toggleName(option.name)} />
                        <span className="network-resource-page__monitoring-table-name">{option.name}</span>
                        <span className="network-resource-page__monitoring-table-meta">{option.ip}</span>
                        <span className="network-resource-page__monitoring-table-tag">{option.zone || "-"}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="network-resource-page__monitoring-modal-summary">
            <div className="network-resource-page__monitoring-panel-header">
              <p className="network-resource-page__monitoring-panel-title">선택된 서버</p>
              <span className="network-resource-page__monitoring-panel-count">{draftSelectedNames.length}건</span>
            </div>
            <div className="network-resource-page__monitoring-summary-table">
              <div className="network-resource-page__monitoring-summary-head">
                <span>서버명</span>
                <span>IP</span>
                <span>제거</span>
              </div>
              <div className="network-resource-page__monitoring-summary-body">
                {draftSelectedNames.length === 0 ? (
                  <p className="network-resource-page__monitoring-selection-hint">
                    비교할 서버를 선택해 주세요.
                  </p>
                ) : (
                  selectedOptions.map((option) => (
                    <div key={option.name} className="network-resource-page__monitoring-summary-row">
                      <span className="network-resource-page__monitoring-table-name">{option.name}</span>
                      <span className="network-resource-page__monitoring-table-meta">
                        {option.ip ? option.ip : "정보 없음"}
                      </span>
                      <button
                        type="button"
                        className="network-resource-page__monitoring-summary-remove"
                        onClick={() => toggleName(option.name)}
                      >
                        제거
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="network-resource-page__monitoring-modal-pagination">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={safePage <= 1}
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
          >
            이전
          </Button>
          <span className="network-resource-page__monitoring-modal-page-indicator">
            {safePage} / {totalPages}
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={safePage >= totalPages}
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
          >
            다음
          </Button>
        </div>

        <div className="network-resource-page__modal-actions">
          <Button type="button" size="sm" variant="ghost" onClick={() => setDraftSelectedNames([])}>
            선택 해제
          </Button>
          <div className="network-resource-page__modal-actions-spacer" />
          <Button type="button" size="sm" variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              onApply(draftSelectedNames);
              onClose();
            }}
          >
            적용
          </Button>
        </div>
      </div>
    </div>
  );
}
