import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Column } from "../../../shared/components/table/DataTable";
import DataTable from "../../../shared/components/table/DataTable";
import CustomSelect from "../../../shared/components/ui/CustomSelect";
import {
  downloadKtSampleFile,
  getKtExcelFileList,
  getKtExcelSheets,
  getKtSampleFiles,
  getKtSheetData,
  uploadKtExcelFile,
} from "../api";
import "../../../features/network/components/ResourceImportModal.css";

export type KtCreateRowStatus = "idle" | "success" | "failed" | "duplicate";

export type KtCreateRow = Record<string, string> & {
  id: string;
  __status: KtCreateRowStatus;
  __message?: string;
};

type ActionBuildResult = {
  payloads: Array<Record<string, unknown>>;
  error?: string;
};

type KtCreateAction = {
  label: string;
  emptyMessage: string;
  build: (row: KtCreateRow) => ActionBuildResult;
  run: (payload: Record<string, unknown>) => Promise<unknown>;
  onSuccess?: (result: unknown, payload: Record<string, unknown>, row: KtCreateRow) => void | Promise<void>;
  resolveSuccessMessage?: (result: unknown, payload: Record<string, unknown>, row: KtCreateRow) => string | Promise<string | undefined> | undefined;
  isDuplicateMessage?: (message: string) => boolean;
};

type KtCreateColumn = {
  key: string;
  header: ReactNode;
  width?: number | string;
  inputSuggestions?: readonly string[];
  getInputSuggestions?: (row: KtCreateRow) => readonly string[];
  inputMode?: "suggest" | "select";
  multiline?: boolean;
  placeholder?: string | ((row: KtCreateRow) => string);
  isDisabled?: (row: KtCreateRow) => boolean;
  selectMenuMinWidth?: number | string;
  selectWrapOptions?: boolean;
};

type Props = {
  open: boolean;
  activeAccountId: string | null;
  onClose: () => void;
  onCreated?: () => void | Promise<void>;
  title: string;
  subtitle: string;
  previewTitle: string;
  sheetName: string;
  columns: KtCreateColumn[];
  fromSheetRow: (row: Record<string, unknown>, index: number) => Record<string, string>;
  validateRow?: (row: KtCreateRow) => string[];
  getWarnings?: (rows: KtCreateRow[]) => string[];
  primaryAction: KtCreateAction;
  secondaryAction?: KtCreateAction;
  successStatusText?: string;
};

function getStatusText(status: KtCreateRowStatus, successStatusText?: string) {
  if (status === "success") return successStatusText || "성공";
  if (status === "failed") return "실패";
  if (status === "duplicate") return "중복";
  return "대기";
}

function createRowId(seed: string, index: number) {
  return `${seed || "row"}-${index + 1}-${Math.random().toString(36).slice(2, 8)}`;
}

function defaultDuplicateMessage(message: string) {
  const lowered = message.toLowerCase();
  return message.includes("이미 존재") || lowered.includes("already") || lowered.includes("exists");
}

function getCreateColumnWidth(key: string) {
  const normalized = key.toLowerCase();

  if (normalized.includes("name")) return 180;
  if (normalized.includes("ip")) return 160;
  if (normalized.includes("cidr") || normalized.includes("range") || normalized.includes("gateway")) return 170;
  if (normalized.includes("type") || normalized.includes("option") || normalized.includes("protocol")) return 130;
  if (normalized.includes("zone")) return 120;
  if (normalized.includes("port")) return 120;
  if (normalized.includes("memory") || normalized.includes("cpu") || normalized.includes("size")) return 120;
  if (normalized.includes("server")) return 170;
  if (normalized.includes("comment") || normalized.includes("desc") || normalized.includes("url")) return 220;

  return 150;
}

function renderPreviewValue(value: string) {
  const normalized = value.trim();
  if (!normalized) return "-";

  const multiline = normalized.replace(/<br\s*\/?>/gi, "\n");
  if (multiline.includes("\n")) {
    return (
      <div className="network-import-modal__multiline-value">
        {multiline}
      </div>
    );
  }

  return normalized;
}

function getColumnSuggestions(column: KtCreateColumn, row: KtCreateRow) {
  return column.getInputSuggestions?.(row) ?? column.inputSuggestions ?? [];
}

function getColumnPlaceholder(column: KtCreateColumn, row: KtCreateRow) {
  if (typeof column.placeholder === "function") {
    return column.placeholder(row);
  }
  if (typeof column.placeholder === "string") {
    return column.placeholder;
  }
  return typeof column.header === "string" ? `${column.header} 입력` : "값 입력";
}

function isColumnDisabled(column: KtCreateColumn, row: KtCreateRow) {
  return column.isDisabled?.(row) ?? false;
}

type ImportNoticeTone = "neutral" | "warning" | "error";

type ImportNoticeState = {
  tone: ImportNoticeTone;
  message: string;
  emptyText?: string;
};

function resolveImportNoticeState(message: string): ImportNoticeState | null {
  const normalized = message.trim();
  if (!normalized) return null;

  const lowered = normalized.toLowerCase();
  const isInvalidSheet =
    normalized.includes("시트가 없습니다") ||
    normalized.includes("시트를 찾을 수 없습니다") ||
    normalized.includes("설정되지 않은 시트 유형") ||
    normalized.includes("지원되지 않는 시트 유형") ||
    lowered.includes("sheet '") ||
    lowered.includes("sheet \"");
  const isInvalidSchema =
    normalized.includes("필수 컬럼이 누락되었습니다") ||
    (normalized.includes("컬럼") && normalized.includes("누락"));
  const isEmptyData = normalized.includes("엑셀 데이터가 없습니다");

  if (isInvalidSheet) {
    return {
      tone: "warning",
      message: "현재 선택한 파일은 이 리소스 생성에 맞는 시트를 포함하지 않습니다. 올바른 저장 파일이나 샘플 템플릿을 확인해 주세요.",
      emptyText: "현재 파일은 이 리소스 생성에 사용할 수 없습니다. 경고 메시지를 확인해 주세요.",
    };
  }

  if (isInvalidSchema) {
    return {
      tone: "warning",
      message: "선택한 파일의 시트 형식이 현재 리소스와 맞지 않습니다. 샘플 템플릿과 컬럼명을 확인해 주세요.",
      emptyText: "현재 파일의 시트 형식이 맞지 않습니다. 경고 메시지를 확인해 주세요.",
    };
  }

  if (isEmptyData) {
    return {
      tone: "neutral",
      message: normalized,
      emptyText: normalized,
    };
  }

  return {
    tone: "error",
    message: normalized,
    emptyText: "엑셀 데이터를 불러오지 못했습니다. 안내 메시지를 확인해 주세요.",
  };
}

export default function KtExcelCreateModal({
  open,
  activeAccountId,
  onClose,
  onCreated,
  title,
  subtitle,
  previewTitle,
  sheetName,
  columns,
  fromSheetRow,
  validateRow,
  getWarnings,
  primaryAction,
  secondaryAction,
  successStatusText,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const suggestionInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const lastLoadedFileRef = useRef("");
  const inFlightPreviewRequestRef = useRef(0);
  const [files, setFiles] = useState<string[]>([]);
  const [sampleFiles, setSampleFiles] = useState<string[]>([]);
  const [fileName, setFileName] = useState("");
  const [sampleFileName, setSampleFileName] = useState("");
  const [pickedFileName, setPickedFileName] = useState("");
  const [rows, setRows] = useState<KtCreateRow[]>([]);
  const [draftRows, setDraftRows] = useState<KtCreateRow[]>([]);
  const [draftErrors, setDraftErrors] = useState<Record<string, string[]>>({});
  const [isEditMode, setIsEditMode] = useState(false);
  const [activeFailureRowId, setActiveFailureRowId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sampleDownloading, setSampleDownloading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [importError, setImportError] = useState("");
  const [inlineNotice, setInlineNotice] = useState("");
  const [progress, setProgress] = useState("");
  const [processedCount, setProcessedCount] = useState(0);
  const [processingTotal, setProcessingTotal] = useState(0);
  const [activeSuggestion, setActiveSuggestion] = useState<{ rowId: string; key: string } | null>(null);
  const [activeSuggestionRect, setActiveSuggestionRect] = useState<{ top: number; left: number; width: number } | null>(null);

  const tableRows = isEditMode ? draftRows : rows;
  const progressPercent = processingTotal > 0 ? Math.round((processedCount / processingTotal) * 100) : 0;

  const createManagedRow = useCallback((values: Record<string, string>, index: number): KtCreateRow => {
    const nameKey = columns.find((column) => /name/i.test(column.key))?.key;
    const seed = nameKey ? values[nameKey] : values[columns[0]?.key ?? ""];
    const base: Record<string, string> = {};
    for (const column of columns) {
      base[column.key] = values[column.key] ?? "";
    }
    return {
      ...base,
      id: createRowId(seed || previewTitle, index),
      __status: "idle",
      __message: "",
    };
  }, [columns, previewTitle]);

  const createBlankRow = useCallback((index: number): KtCreateRow => {
    const emptyValues = Object.fromEntries(columns.map((column) => [column.key, ""]));
    return createManagedRow(emptyValues, index);
  }, [columns, createManagedRow]);

  const refreshFileList = useCallback(async () => {
    const list = await getKtExcelFileList();
    setFiles(list);
    setFileName((prev) => {
      if (prev && list.includes(prev)) return prev;
      return list[0] ?? "";
    });
  }, []);

  const refreshSampleFileList = useCallback(async () => {
    const list = await getKtSampleFiles();
    setSampleFiles(list);
    setSampleFileName((prev) => {
      if (prev && list.includes(prev)) return prev;
      const preferred = list.find((item) => item.includes("[KTC]") || item.toLowerCase().includes("ktc"));
      return preferred ?? list[0] ?? "";
    });
  }, []);

  const loadPreview = useCallback(async (nextFileName: string) => {
    if (!nextFileName) {
      inFlightPreviewRequestRef.current += 1;
      setRows([]);
      setDraftRows([]);
      setDraftErrors({});
      setIsEditMode(false);
      setActiveFailureRowId(null);
      setImportError("");
      setInlineNotice("");
      setLoading(false);
      setProgress("");
      return;
    }

    const requestId = ++inFlightPreviewRequestRef.current;
    setLoading(true);
    setImportError("");
    setInlineNotice("");
    setProgress("엑셀 데이터 조회중");
    try {
      const availableSheets = await getKtExcelSheets(nextFileName);
      if (requestId !== inFlightPreviewRequestRef.current) return;
      if (!availableSheets.includes(sheetName)) {
        throw new Error(`선택한 엑셀 파일에 '${sheetName}' 시트가 없습니다.`);
      }

      const data = await getKtSheetData(nextFileName, sheetName);
      if (requestId !== inFlightPreviewRequestRef.current) return;
      const previewRows = data.map((row, index) => createManagedRow(fromSheetRow(row, index), index));
      setRows(previewRows);
      setDraftRows([]);
      setDraftErrors({});
      setIsEditMode(false);
      setActiveFailureRowId(null);
      if (previewRows.length === 0) {
        setImportError("엑셀 데이터가 없습니다. 파일 또는 시트를 확인해 주세요.");
      }
    } catch (nextError) {
      if (requestId !== inFlightPreviewRequestRef.current) return;
      setRows([]);
      setDraftRows([]);
      setDraftErrors({});
      setIsEditMode(false);
      setActiveFailureRowId(null);
      setImportError(nextError instanceof Error ? nextError.message : "엑셀 데이터를 불러오지 못했습니다.");
    } finally {
      if (requestId !== inFlightPreviewRequestRef.current) return;
      setLoading(false);
      setProgress("");
    }
  }, [createManagedRow, fromSheetRow, sheetName]);

  useEffect(() => {
    if (!open) {
      setFiles([]);
      setSampleFiles([]);
      setFileName("");
      setSampleFileName("");
      setPickedFileName("");
      setRows([]);
      setDraftRows([]);
      setDraftErrors({});
      setIsEditMode(false);
      setActiveFailureRowId(null);
      setLoading(false);
      setUploading(false);
      setSampleDownloading(false);
      setCreating(false);
      setImportError("");
      setInlineNotice("");
      setProgress("");
      setProcessedCount(0);
      setProcessingTotal(0);
      setActiveSuggestion(null);
      lastLoadedFileRef.current = "";
      inFlightPreviewRequestRef.current += 1;
      return;
    }

    void Promise.all([refreshFileList(), refreshSampleFileList()]);
  }, [open, refreshFileList, refreshSampleFileList]);

  useEffect(() => {
    if (!open) return;

    inFlightPreviewRequestRef.current += 1;
    lastLoadedFileRef.current = "";
    setFiles([]);
    setSampleFiles([]);
    setFileName("");
    setSampleFileName("");
    setPickedFileName("");
    setRows([]);
    setDraftRows([]);
    setDraftErrors({});
    setIsEditMode(false);
    setActiveFailureRowId(null);
    setImportError("");
    setInlineNotice("");
    setLoading(false);
    setUploading(false);
    setProgress("");
    setProcessedCount(0);
    setProcessingTotal(0);
    void Promise.all([refreshFileList(), refreshSampleFileList()]);
  }, [activeAccountId, open, refreshFileList, refreshSampleFileList]);

  useEffect(() => {
    if (!open || !fileName) return;
    if (lastLoadedFileRef.current === fileName) return;
    lastLoadedFileRef.current = fileName;
    void loadPreview(fileName);
  }, [open, fileName, loadPreview]);

  async function onUploadFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setImportError("");
    setInlineNotice("");
    setPickedFileName(file.name);
    try {
      await uploadKtExcelFile(file);
      await refreshFileList();
      setFileName(file.name);
      lastLoadedFileRef.current = "";
    } catch (nextError) {
      setImportError(nextError instanceof Error ? nextError.message : "엑셀 업로드에 실패했습니다.");
    } finally {
      setUploading(false);
    }
  }

  function onUploadInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    void onUploadFile(file);
    event.target.value = "";
  }

  async function onDownloadSampleTemplate() {
    if (!sampleFileName || sampleDownloading) return;

    setSampleDownloading(true);
    setImportError("");
    setInlineNotice("");
    try {
      const { blob, filename } = await downloadKtSampleFile(sampleFileName);
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = filename;
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(downloadUrl);
    } catch (nextError) {
      setImportError(nextError instanceof Error ? nextError.message : "샘플 템플릿 다운로드 실패");
    } finally {
      setSampleDownloading(false);
    }
  }

  function onStartEdit() {
    if (rows.length === 0 || loading || uploading || creating) return;
    setDraftRows(rows.map((row) => ({ ...row })));
    setDraftErrors({});
    setIsEditMode(true);
    setActiveFailureRowId(null);
    setActiveSuggestion(null);
    setImportError("");
    setInlineNotice("");
  }

  function onCancelEdit() {
    setDraftRows([]);
    setDraftErrors({});
    setIsEditMode(false);
    setActiveFailureRowId(null);
    setActiveSuggestion(null);
    setInlineNotice("");
  }

  function onAddDraftRow() {
    setDraftRows((prev) => [...prev, createBlankRow(prev.length)]);
    setDraftErrors({});
    setInlineNotice("");
  }

  function onDeleteDraftRow(rowId: string) {
    setDraftRows((prev) => prev.filter((row) => row.id !== rowId));
    setDraftErrors((prev) => {
      const next = { ...prev };
      delete next[rowId];
      return next;
    });
    setInlineNotice("");
  }

  function onDraftChange(rowId: string, key: string, value: string) {
    setDraftRows((prev) => prev.map((row) => (row.id === rowId ? { ...row, [key]: value } : row)));
    setDraftErrors((prev) => {
      if (!prev[rowId]) return prev;
      const next = { ...prev };
      delete next[rowId];
      return next;
    });
    setInlineNotice("");
  }

  function getFilteredSuggestions(column: KtCreateColumn, row: KtCreateRow) {
    if (isColumnDisabled(column, row)) {
      return [] as readonly string[];
    }

    const options = getColumnSuggestions(column, row);
    const term = (row[column.key] ?? "").trim().toLowerCase();
    if (!term) {
      return options.slice(0, 12);
    }
    return options
      .filter((option) => option.toLowerCase().includes(term))
      .slice(0, 12);
  }

  function getSuggestionRefKey(rowId: string, key: string) {
    return `${rowId}:${key}`;
  }

  const activeSuggestionContext = useMemo(() => {
    if (!activeSuggestion) return null;
    const row = draftRows.find((item) => item.id === activeSuggestion.rowId);
    const column = columns.find((item) => item.key === activeSuggestion.key);
    if (!row || !column) return null;
    return {
      row,
      column,
      options: getFilteredSuggestions(column, row),
    };
  }, [activeSuggestion, columns, draftRows]);

  useEffect(() => {
    if (!activeSuggestionContext) return;
    if (isColumnDisabled(activeSuggestionContext.column, activeSuggestionContext.row)) {
      setActiveSuggestion(null);
    }
  }, [activeSuggestionContext]);

  useEffect(() => {
    if (!activeSuggestion) {
      setActiveSuggestionRect(null);
      return;
    }

    const input = suggestionInputRefs.current[getSuggestionRefKey(activeSuggestion.rowId, activeSuggestion.key)];
    if (!input) {
      setActiveSuggestionRect(null);
      return;
    }

    const updateRect = () => {
        const rect = input.getBoundingClientRect();
        const viewportPadding = 12;
        const estimatedHeight = 260;
        const panelWidth = Math.min(420, Math.max(340, rect.width));
        const left = Math.max(viewportPadding, Math.min(rect.left, window.innerWidth - panelWidth - viewportPadding));
        let top = rect.bottom + 6;

        if (top + estimatedHeight > window.innerHeight - viewportPadding) {
          top = Math.max(viewportPadding, rect.top - estimatedHeight - 6);
        }

        setActiveSuggestionRect({
          top,
          left,
          width: panelWidth,
        });
      };

    updateRect();
    window.addEventListener("resize", updateRect);
    window.addEventListener("scroll", updateRect, true);
    return () => {
      window.removeEventListener("resize", updateRect);
      window.removeEventListener("scroll", updateRect, true);
    };
  }, [activeSuggestion]);

  function onApplyEdit() {
    const nextErrors: Record<string, string[]> = {};
    if (validateRow) {
      for (const row of draftRows) {
        const errors = validateRow(row);
        if (errors.length > 0) {
          nextErrors[row.id] = errors;
        }
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setDraftErrors(nextErrors);
      setInlineNotice("");
      return;
    }

    setRows(draftRows.map((row) => ({ ...row, __status: "idle", __message: "" })));
    setDraftRows([]);
    setDraftErrors({});
    setIsEditMode(false);
    setActiveFailureRowId(null);
    setInlineNotice("");
    setProcessedCount(0);
    setProcessingTotal(0);
  }

  async function runAction(action: KtCreateAction) {
    if (rows.length === 0 || creating || loading || uploading || isEditMode) return;

    const units = rows.map((row, index) => ({ row, index, result: action.build(row) }));
    const actionable = units.filter((unit) => unit.result.payloads.length > 0 || unit.result.error);

    if (actionable.length === 0) {
      setInlineNotice(action.emptyMessage);
      return;
    }

    setCreating(true);
    setImportError("");
    setInlineNotice("");
    setProgress(`${action.label} 처리중`);
    setProcessedCount(0);
    setProcessingTotal(actionable.length);
    setActiveFailureRowId(null);
    setRows((prev) => prev.map((row) => ({ ...row, __status: "idle", __message: "" })));

    let successCount = 0;
    const nextRows = [...rows];

    for (let step = 0; step < actionable.length; step += 1) {
      const unit = actionable[step];
      const duplicateChecker = action.isDuplicateMessage ?? defaultDuplicateMessage;
      let nextStatus: KtCreateRowStatus = "idle";
      let nextMessage = "";

      if (unit.result.error) {
        nextStatus = "failed";
        nextMessage = unit.result.error;
      } else {
        let sawSuccess = false;
        let sawDuplicate = false;
        let sawFailure = false;
        const messages: string[] = [];
        let successMessage = "";

        for (const payload of unit.result.payloads) {
          try {
            const result = await action.run(payload);
            await action.onSuccess?.(result, payload, unit.row);
            const resolvedMessage = await action.resolveSuccessMessage?.(result, payload, unit.row);
            if (resolvedMessage) {
              successMessage = resolvedMessage;
            }
            sawSuccess = true;
          } catch (nextError) {
            const message = nextError instanceof Error ? nextError.message : `${action.label}에 실패했습니다.`;
            messages.push(message);
            if (duplicateChecker(message)) {
              sawDuplicate = true;
            } else {
              sawFailure = true;
            }
          }
        }

        if (sawFailure) {
          nextStatus = "failed";
          nextMessage = messages[0] ?? `${action.label}에 실패했습니다.`;
        } else if (sawDuplicate) {
          nextStatus = "duplicate";
          nextMessage = messages[0] ?? "중복 데이터입니다.";
        } else if (sawSuccess) {
          nextStatus = "success";
          nextMessage = successMessage;
        }
      }

      nextRows[unit.index] = {
        ...nextRows[unit.index],
        __status: nextStatus,
        __message: nextMessage,
      };
      setRows([...nextRows]);
      setProcessedCount(step + 1);

      if (nextStatus === "success") {
        successCount += 1;
      }
    }

    setCreating(false);
    setProgress("");

    if (successCount > 0) {
      await onCreated?.();
    }
  }

  function onPreviewRowClick(row: KtCreateRow) {
    if (isEditMode) return;
    if (row.__status !== "failed" && row.__status !== "duplicate") {
      setActiveFailureRowId(null);
      return;
    }
    setActiveFailureRowId((prev) => (prev === row.id ? null : row.id));
  }

  const columnsForTable = useMemo<Column<KtCreateRow>[]>(() => {
    const statusColumn: Column<KtCreateRow> = {
      key: "__status",
      header: "상태",
    width: 120,
      sortable: true,
      align: "center",
      render: (row: KtCreateRow) => (
        <div className="network-import-modal__status-cell">
          <span className={`network-import-modal__status-pill network-import-modal__status-${row.__status}`}>
            {getStatusText(row.__status, successStatusText)}
          </span>
          {row.__status === "success" && row.__message ? (
            <span className="network-import-modal__status-note">{row.__message}</span>
          ) : null}
        </div>
      ),
      sortValue: (row: KtCreateRow) => row.__status,
      tooltip: () => "",
      ellipsis: false,
    };

    const valueColumns: Column<KtCreateRow>[] = columns.map((column) => ({
        key: column.key,
        header: column.header,
        width: column.width ?? getCreateColumnWidth(column.key),
        sortable: true,
        align: "left" as const,
        ellipsis: true,
        render: (row: KtCreateRow) => {
          const disabled = isColumnDisabled(column, row);
          const placeholder = getColumnPlaceholder(column, row);
          const hasSuggestions = column.inputSuggestions !== undefined || column.getInputSuggestions !== undefined;
          const inputMode = column.inputMode ?? "suggest";
          const options = getColumnSuggestions(column, row);
          const currentValue = row[column.key] ?? "";
          const hasCurrentOption = !currentValue || options.includes(currentValue);

          return isEditMode ? (
            column.multiline ? (
              <textarea
                className="network-import-modal__inline-textarea"
                value={row[column.key] ?? ""}
                placeholder={placeholder}
                disabled={disabled}
                onChange={(event) => onDraftChange(row.id, column.key, event.target.value)}
                rows={3}
              />
            ) : (
              hasSuggestions && inputMode === "select" ? (
                <CustomSelect
                  size="sm"
                  className="network-import-modal__inline-select"
                  ariaLabel={`${String(column.header)} 선택`}
                  value={currentValue}
                  placeholder="선택"
                  disabled={disabled}
                  menuMinWidth={column.selectMenuMinWidth}
                  wrapOptionLabel={column.selectWrapOptions}
                  onChange={(value) => onDraftChange(row.id, column.key, value)}
                  options={[
                    { value: "", label: "선택" },
                    ...(!hasCurrentOption && currentValue
                      ? [{ value: currentValue, label: `${currentValue} (현재 값)` }]
                      : []),
                    ...options.map((option) => ({ value: option, label: option })),
                  ]}
                />
              ) : hasSuggestions ? (
                <div className="network-import-modal__autocomplete">
                  <input
                    ref={(element) => {
                      suggestionInputRefs.current[getSuggestionRefKey(row.id, column.key)] = element;
                    }}
                    className="network-import-modal__inline-input"
                    value={row[column.key] ?? ""}
                    placeholder={placeholder}
                    autoComplete="off"
                    disabled={disabled}
                    onFocus={() => {
                      if (!disabled) {
                        setActiveSuggestion({ rowId: row.id, key: column.key });
                      }
                    }}
                    onBlur={() => {
                      window.setTimeout(() => {
                        setActiveSuggestion((prev) =>
                          prev?.rowId === row.id && prev?.key === column.key ? null : prev,
                        );
                      }, 100);
                    }}
                    onChange={(event) => {
                      onDraftChange(row.id, column.key, event.target.value);
                      if (!disabled) {
                        setActiveSuggestion({ rowId: row.id, key: column.key });
                      }
                    }}
                  />
                </div>
              ) : (
                <input
                  className="network-import-modal__inline-input"
                  value={row[column.key] ?? ""}
                  placeholder={placeholder}
                  disabled={disabled}
                  onChange={(event) => onDraftChange(row.id, column.key, event.target.value)}
                />
              )
            )
          ) : (
            renderPreviewValue(row[column.key] || "")
          );
        },
        sortValue: (row: KtCreateRow) => row[column.key] || "",
        tooltip: () => "",
      }));

    const baseColumns: Column<KtCreateRow>[] = [statusColumn, ...valueColumns];

    if (!isEditMode) return baseColumns;

    return [
      ...baseColumns,
      {
        key: "__action",
        header: "삭제",
        width: 80,
        sortable: false,
        align: "center",
        render: (row: KtCreateRow) => (
          <button
            type="button"
            className="network-import-modal__inline-delete-btn"
            onClick={(event) => {
              event.stopPropagation();
              onDeleteDraftRow(row.id);
            }}
          >
            삭제
          </button>
        ),
        tooltip: () => "",
        ellipsis: false,
      },
    ];
  }, [columns, isEditMode, successStatusText]);

  const rowCountLabel = useMemo(() => `${tableRows.length} row(s)`, [tableRows.length]);
  const rowNumberMap = useMemo(
    () => Object.fromEntries(tableRows.map((row, index) => [row.id, index + 1])),
    [tableRows],
  );
  const warningList = useMemo(
    () => (getWarnings ? getWarnings(tableRows) : []),
    [getWarnings, tableRows],
  );
  const draftErrorList = useMemo(
    () => draftRows.flatMap((row, index) => (draftErrors[row.id] ?? []).map((message) => `행 ${index + 1}: ${message}`)),
    [draftErrors, draftRows],
  );
  const draftErrorSummaryText = useMemo(
    () => `검증 오류 ${draftErrorList.length}건`,
    [draftErrorList.length],
  );
  const warningSummaryText = useMemo(
    () => `주의사항 ${warningList.length}건`,
    [warningList.length],
  );
  const importNotice = useMemo(() => resolveImportNoticeState(importError), [importError]);
  const previewEmptyText = loading ? "데이터 조회중..." : importNotice?.emptyText ?? "엑셀 데이터가 비어있습니다.";

  if (!open) return null;

  return (
    <div className="network-import-modal">
      <div className="network-import-modal__backdrop" onClick={onClose} />
      <div className="network-import-modal__sheet">
        <header className="network-import-modal__header">
          <div className="network-import-modal__title-wrap">
            <h3 className="network-import-modal__title">{title}</h3>
            <p className="network-import-modal__subtitle">{subtitle}</p>
          </div>
          <button className="network-import-modal__close" type="button" onClick={onClose} aria-label="close">
            ✕
          </button>
        </header>

        <div className="network-import-modal__content">
          <div className="network-import-modal__controls">
            <div className="network-import-modal__control-grid">
              <div className="network-import-modal__field">
                <span className="network-import-modal__label">엑셀 파일 업로드</span>
                <div className="network-import-modal__file-row">
                  <label
                    className={`network-import-modal__file-trigger${uploading ? " is-disabled" : ""}`}
                    aria-disabled={uploading}
                    onClick={(event) => {
                      if (uploading) {
                        event.preventDefault();
                      }
                    }}
                  >
                    <span>{uploading ? "업로드 중..." : "파일 선택"}</span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx"
                      onChange={onUploadInputChange}
                      disabled={uploading}
                    />
                  </label>
                  <span className="network-import-modal__file-name">
                    {pickedFileName || fileName || "선택된 파일 없음"}
                  </span>
                </div>
              </div>

              <div className="network-import-modal__field">
                <span className="network-import-modal__label">샘플 템플릿</span>
                <div className="network-import-modal__file-row">
                  <CustomSelect
                    size="md"
                    className="network-import-modal__select"
                    ariaLabel="샘플 템플릿 선택"
                    value={sampleFileName}
                    onChange={setSampleFileName}
                    disabled={sampleFiles.length === 0}
                    options={
                      sampleFiles.length === 0
                        ? [{ value: "", label: "샘플 파일 없음", disabled: true }]
                        : sampleFiles.map((item) => ({ value: item, label: item }))
                    }
                  />
                  <button
                    type="button"
                    className="network-import-modal__ghost-btn"
                    onClick={() => void onDownloadSampleTemplate()}
                    disabled={!sampleFileName || sampleDownloading || sampleFiles.length === 0}
                    title={sampleFileName || "샘플 파일 선택"}
                  >
                    {sampleDownloading ? "다운로드 중..." : "다운로드"}
                  </button>
                </div>
              </div>
            </div>

            <div className="network-import-modal__control-grid network-import-modal__control-grid--two">
              <div className="network-import-modal__field">
                <span className="network-import-modal__label">저장 파일</span>
                <CustomSelect
                  size="md"
                  className="network-import-modal__select"
                  ariaLabel="저장 파일 선택"
                  value={fileName}
                  onChange={(value) => {
                    lastLoadedFileRef.current = "";
                    setFileName(value);
                  }}
                  options={[{ value: "", label: "선택" }, ...files.map((item) => ({ value: item, label: item }))]}
                />
              </div>

              <div className="network-import-modal__field">
                <span className="network-import-modal__label">시트</span>
                <CustomSelect
                  size="md"
                  className="network-import-modal__select"
                  ariaLabel="시트 선택"
                  value={sheetName}
                  disabled
                  onChange={() => {}}
                  options={[{ value: sheetName, label: sheetName || "선택" }]}
                />
              </div>
            </div>

            <div className="network-import-modal__actions">
              <p className="network-import-modal__hint">
                {tableRows.length > 0 ? `${rowCountLabel} • ` : ""}
                파일 선택 후 데이터가 표로 표시됩니다. 시트 헤더가 다를 경우 샘플 템플릿으로 컬럼명을 맞춰 주세요.
              </p>
            </div>

            {inlineNotice ? (
              <p className="network-import-modal__hint network-import-modal__hint--strong">
                {inlineNotice}
              </p>
            ) : null}

            {isEditMode && draftErrorList.length > 0 ? (
              <details className="network-import-modal__error-list-wrap">
                <summary className="network-import-modal__collapsible-summary">
                  <span className="network-import-modal__hint network-import-modal__hint--strong">
                    {draftErrorSummaryText}
                  </span>
                  <span className="network-import-modal__collapsible-summary-meta">
                    상세 보기
                  </span>
                </summary>
                <ul className="network-import-modal__error-list">
                  {draftErrorList.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </details>
            ) : null}

            {warningList.length > 0 ? (
              <details className="network-import-modal__warning-list-wrap">
                <summary className="network-import-modal__collapsible-summary">
                  <span className="network-import-modal__hint network-import-modal__hint--strong">
                    {warningSummaryText}
                  </span>
                  <span className="network-import-modal__collapsible-summary-meta">
                    상세 보기
                  </span>
                </summary>
                <ul className="network-import-modal__warning-list">
                  {warningList.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </details>
            ) : null}

            {(loading || creating) ? (
              <div className="network-import-modal__progress-wrap">
                <p className="network-import-modal__hint">{progress || "처리중"}</p>
                <div className="network-import-modal__progress" role="progressbar" aria-valuemin={0} aria-valuemax={processingTotal} aria-valuenow={processedCount}>
                  <div className="network-import-modal__progress-bar">
                    <div className="network-import-modal__progress-value" style={{ width: `${progressPercent}%` }} />
                  </div>
                </div>
              </div>
            ) : null}

            {importNotice ? (
              importNotice.tone === "warning" ? (
                <div className="network-import-modal__message-box network-import-modal__message-box--warning">
                  <p className="network-import-modal__hint network-import-modal__hint--strong">파일 확인 필요</p>
                  <p className="network-import-modal__hint">{importNotice.message}</p>
                </div>
              ) : importNotice.tone === "error" ? (
                <div className="network-import-modal__message-box network-import-modal__message-box--error">
                  <p className="network-import-modal__hint network-import-modal__hint--strong">불러오기 실패</p>
                  <p className="network-import-modal__hint">{importNotice.message}</p>
                </div>
              ) : (
                <p className="network-import-modal__hint">{importNotice.message}</p>
              )
            ) : null}
          </div>

          <div className="network-import-modal__preview">
            <div className="network-import-modal__preview-head">
              <div className="network-import-modal__preview-head-left">
                {!isEditMode ? (
                  <>
                    <button
                      type="button"
                      className="network-import-modal__primary-btn network-import-modal__primary-btn--compact"
                      onClick={() => void runAction(primaryAction)}
                      disabled={rows.length === 0 || loading || uploading || creating}
                    >
                      {creating ? `${primaryAction.label}...` : primaryAction.label}
                    </button>
                    {secondaryAction ? (
                      <button
                        type="button"
                        className="network-import-modal__ghost-btn"
                        onClick={() => void runAction(secondaryAction)}
                        disabled={rows.length === 0 || loading || uploading || creating}
                      >
                        {secondaryAction.label}
                      </button>
                    ) : null}
                  </>
                ) : null}
              </div>
              <div className="network-import-modal__preview-actions">
                {!isEditMode ? (
                  <button
                    type="button"
                    className="network-import-modal__ghost-btn"
                    onClick={onStartEdit}
                    disabled={rows.length === 0 || loading || uploading || creating}
                  >
                    edit
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="network-import-modal__ghost-btn"
                      onClick={onAddDraftRow}
                      disabled={loading || uploading || creating}
                    >
                      행 추가
                    </button>
                    <button
                      type="button"
                      className="network-import-modal__ghost-btn"
                      onClick={onCancelEdit}
                      disabled={loading || uploading || creating}
                    >
                      편집 취소
                    </button>
                    <button
                      type="button"
                      className="network-import-modal__primary-btn"
                      onClick={onApplyEdit}
                      disabled={loading || uploading || creating}
                    >
                      저장
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="network-import-modal__table-wrap network-import-modal__table-wrap--selection-mode">
              {creating ? (
                <div className="network-import-modal__creating-overlay" aria-live="polite">
                  <div className="network-import-modal__creating-overlay-card">
                    <strong>생성중...</strong>
                    <span>
                      {progress || `${primaryAction.label} 처리중`}
                      {processingTotal > 0 ? ` (${processedCount}/${processingTotal})` : ""}
                    </span>
                  </div>
                </div>
              ) : null}
              <DataTable<KtCreateRow>
                rows={tableRows}
                rowKey={(row, index) => `${row.id}-${index}`}
                columns={columnsForTable}
                tableLayout="fixed"
                density="compact"
                emptyText={previewEmptyText}
                hideCellTooltips
                onRowClick={onPreviewRowClick}
                rowClassName={(row) =>
                  `network-import-modal__row-${row.__status}${
                    draftErrors[row.id]?.length ? " network-import-modal__row-validation-error" : ""
                  }`
                }
                expandedRow={(row) =>
                  !isEditMode &&
                  (row.__status === "failed" || row.__status === "duplicate") &&
                  row.id === activeFailureRowId ? (
                    <div
                      className={`network-import-modal__failure-popover ${
                        row.__status === "duplicate" ? "network-import-modal__failure-popover--duplicate" : ""
                      }`}
                      role="tooltip"
                      aria-live="polite"
                    >
                      <div className="network-import-modal__failure-popover-title">
                        {row.__status === "duplicate" ? "중복 상세" : "실패 상세"} (행 {rowNumberMap[row.id] ?? "-"})
                        <button
                          type="button"
                          className="network-import-modal__failure-popover-close"
                          onClick={(event) => {
                            event.stopPropagation();
                            setActiveFailureRowId(null);
                          }}
                          aria-label="실패 상세 닫기"
                        >
                          ✕
                        </button>
                      </div>
                      <div className="network-import-modal__failure-popover-body">
                        {row.__message || (row.__status === "duplicate" ? "중복 데이터입니다." : "처리에 실패했습니다.")}
                      </div>
                    </div>
                  ) : null
                }
              />
            </div>
          </div>

        </div>
      </div>
      {activeSuggestionContext && activeSuggestionRect
        ? createPortal(
            <div
              className="network-import-modal__autocomplete-menu network-import-modal__autocomplete-menu--portal"
              style={{
                top: `${activeSuggestionRect.top}px`,
                left: `${activeSuggestionRect.left}px`,
                width: `${activeSuggestionRect.width}px`,
                maxWidth: `calc(100vw - ${activeSuggestionRect.left + 12}px)`,
              }}
            >
              {activeSuggestionContext.options.length > 0 ? (
                activeSuggestionContext.options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className="network-import-modal__autocomplete-option"
                    onMouseDown={(event) => {
                      event.preventDefault();
                      onDraftChange(activeSuggestionContext.row.id, activeSuggestionContext.column.key, option);
                      setActiveSuggestion(null);
                    }}
                  >
                    {option}
                  </button>
                ))
              ) : (
                <div className="network-import-modal__autocomplete-empty">추천값 없음</div>
              )}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
