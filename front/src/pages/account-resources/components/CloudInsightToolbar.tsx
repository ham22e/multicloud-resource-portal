import Button from "../../../shared/components/ui/Button";
import CustomSelect from "../../../shared/components/ui/CustomSelect";

type RegionOption = {
  value: string;
  label: string;
};

type VpcOption = {
  vpcNo: string;
  vpcName: string;
};

type Props = {
  regionCode: string;
  availableRegionOptions: ReadonlyArray<RegionOption>;
  onChangeRegion: (nextRegionCode: string) => void;
  vpcNo: string;
  vpcList: VpcOption[];
  onChangeVpcNo: (nextVpcNo: string) => void;
  insightDate: string;
  onChangeInsightDate: (value: string) => void;
  insightStartTime: string;
  insightEndTime: string;
  onChangeInsightStartTime: (value: string) => void;
  onChangeInsightEndTime: (value: string) => void;
  insightIncludeVm: boolean;
  insightIncludeCdb: boolean;
  onChangeInsightIncludeVm: (checked: boolean) => void;
  onChangeInsightIncludeCdb: (checked: boolean) => void;
  selectedInsightServerCount: number;
  cloudInsightServerOptionsCount: number;
  isCloudInsightServerLoading: boolean;
  isCloudInsightQueryRunning: boolean;
  cloudInsightProgressText: string;
  onOpenServerSelect: () => void;
  canOpenServerSelect: boolean;
  onFetch: () => void;
  canFetch: boolean;
  onCancelFetch: () => void;
  onClearServerSelection: () => void;
  onExcelExport: () => void;
  canExcelExport: boolean;
};

export default function CloudInsightToolbar({
  regionCode,
  availableRegionOptions,
  onChangeRegion,
  vpcNo,
  vpcList,
  onChangeVpcNo,
  insightDate,
  onChangeInsightDate,
  insightStartTime,
  insightEndTime,
  onChangeInsightStartTime,
  onChangeInsightEndTime,
  insightIncludeVm,
  insightIncludeCdb,
  onChangeInsightIncludeVm,
  onChangeInsightIncludeCdb,
  selectedInsightServerCount,
  cloudInsightServerOptionsCount,
  isCloudInsightServerLoading,
  isCloudInsightQueryRunning,
  cloudInsightProgressText,
  onOpenServerSelect,
  canOpenServerSelect,
  onFetch,
  canFetch,
  onCancelFetch,
  onClearServerSelection,
  onExcelExport,
  canExcelExport,
}: Props) {
  const showLargeSelectionWarning = selectedInsightServerCount >= 30;
  const showLargeAllWarning = selectedInsightServerCount === 0 && cloudInsightServerOptionsCount >= 100;
  const regionOptions = availableRegionOptions.length === 0
    ? [{ value: regionCode, label: "리전 정보를 불러오는 중" }]
    : availableRegionOptions;
  const vpcSelectOptions = vpcList.length === 0
    ? [{ value: "", label: "VPC 없음" }]
    : vpcList.map((vpc) => ({ value: vpc.vpcNo, label: vpc.vpcName }));

  return (
    <>
      <div className="cloud-insight-controls-row cloud-insight-controls-row--top">
        <div className="resource-page__control">
          <CustomSelect
            size="sm"
            className="resource-page__select"
            ariaLabel="리전 선택"
            value={regionCode}
            options={regionOptions}
            onChange={onChangeRegion}
            disabled={availableRegionOptions.length <= 1 || isCloudInsightQueryRunning}
          />
        </div>
        <div className="resource-page__control">
          <CustomSelect
            size="sm"
            className="resource-page__select"
            ariaLabel="VPC 선택"
            value={vpcNo}
            options={vpcSelectOptions}
            onChange={onChangeVpcNo}
            disabled={!vpcList.length || isCloudInsightQueryRunning}
          />
        </div>
        <div className="resource-page__control">
          <input
            type="date"
            aria-label="Cloud Insight 조회 날짜"
            value={insightDate}
            onChange={(e) => onChangeInsightDate(e.target.value)}
            disabled={isCloudInsightQueryRunning}
          />
        </div>
        <div className="resource-page__control cloud-insight-time-range">
          <input
            type="time"
            aria-label="Cloud Insight 시작 시간"
            value={insightStartTime}
            onChange={(e) => onChangeInsightStartTime(e.target.value)}
            disabled={isCloudInsightQueryRunning}
          />
          <span className="cloud-insight-time-range__sep">~</span>
          <input
            type="time"
            aria-label="Cloud Insight 종료 시간"
            value={insightEndTime}
            onChange={(e) => onChangeInsightEndTime(e.target.value)}
            disabled={isCloudInsightQueryRunning}
          />
        </div>
      </div>
      <div className="cloud-insight-controls-row cloud-insight-controls-row--bottom">
        <div className="resource-page__control">
          <label className="resource-page__check">
            <input
              type="checkbox"
              checked={insightIncludeVm}
              onChange={(e) => onChangeInsightIncludeVm(e.target.checked)}
              disabled={isCloudInsightQueryRunning}
            />
            VM
          </label>
        </div>
        <div className="resource-page__control">
          <label className="resource-page__check">
            <input
              type="checkbox"
              checked={insightIncludeCdb}
              onChange={(e) => onChangeInsightIncludeCdb(e.target.checked)}
              disabled={isCloudInsightQueryRunning}
            />
            CDB
          </label>
        </div>
        <div className="resource-page__control">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onOpenServerSelect}
            disabled={!canOpenServerSelect || isCloudInsightQueryRunning}
          >
            서버 선택
          </Button>
        </div>
        <p className="network-resource-page__monitoring-selection-title">
          선택 서버 {selectedInsightServerCount}건
        </p>
      </div>
      <div className="network-resource-page__monitoring-controls">
        {isCloudInsightServerLoading ? (
          <p className="network-resource-page__monitoring-selection-hint">서버 목록 조회중...</p>
        ) : (
          <p className="network-resource-page__monitoring-selection-hint">
            {selectedInsightServerCount === 0
              ? `선택한 서버가 없으면 현재 조건 기준 전체 서버 ${cloudInsightServerOptionsCount}건을 조회합니다.`
              : `선택한 서버 ${selectedInsightServerCount}건 기준으로 Cloud Insight 데이터를 조회합니다.`}
          </p>
        )}
        {showLargeSelectionWarning ? (
          <p className="network-resource-page__monitoring-selection-warning">
            선택 서버 수가 많아 조회 시간이 길어질 수 있습니다.
          </p>
        ) : null}
        {showLargeAllWarning ? (
          <p className="network-resource-page__monitoring-selection-warning">
            전체 대상 수가 많아 조회 시간이 길어질 수 있습니다.
          </p>
        ) : null}
        <div className="network-resource-page__monitoring-button-row">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={isCloudInsightQueryRunning ? onCancelFetch : onFetch}
            disabled={!isCloudInsightQueryRunning && !canFetch}
          >
            {isCloudInsightQueryRunning ? "조회 중단" : "조회"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClearServerSelection}
            disabled={selectedInsightServerCount === 0 || isCloudInsightQueryRunning}
          >
            선택 해제
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onExcelExport}
            disabled={!canExcelExport}
          >
            엑셀 저장
          </Button>
        </div>
        {isCloudInsightQueryRunning && cloudInsightProgressText ? (
          <p className="network-resource-page__monitoring-selection-hint">{cloudInsightProgressText}</p>
        ) : null}
      </div>
    </>
  );
}
