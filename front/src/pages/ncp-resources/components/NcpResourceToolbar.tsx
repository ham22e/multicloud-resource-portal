import CloudInsightToolbar from "../../account-resources/components/CloudInsightToolbar";
import Button from "../../../shared/components/ui/Button";
import CustomSelect from "../../../shared/components/ui/CustomSelect";
import type { NcpAcgRuleDirection } from "../../../features/network/types";
import type { ResourceMode } from "../../../shared/constants/resourceConfig";

type Option = {
  value: string;
  label: string;
};

type VpcOption = {
  vpcNo: string;
  vpcName: string;
};

type Props = {
  mode: ResourceMode;
  requiresVpc: boolean;
  regionCode: string;
  availableRegionOptions: ReadonlyArray<Option>;
  onChangeRegion: (nextRegionCode: string) => void;
  vpcNo: string;
  vpcList: VpcOption[];
  onChangeVpcNo: (nextVpcNo: string) => void;
  acgOptions: Array<{ value: string; label: string }>;
  selectedAcgRuleAcgNo: string;
  onChangeSelectedAcgRuleAcgNo: (value: string) => void;
  selectedAcgRuleDirection: NcpAcgRuleDirection;
  onChangeSelectedAcgRuleDirection: (value: NcpAcgRuleDirection) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  searchScope: string;
  searchScopeOptions: Array<{ value: string; label: string }>;
  onChangeSearchScope: (value: string) => void;
  query: string;
  searchPlaceholder: string;
  onChangeQuery: (value: string) => void;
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
  onOpenCloudInsightServerSelect: () => void;
  canOpenCloudInsightServerSelect: boolean;
  onCloudInsightFetch: () => void;
  canCloudInsightFetch: boolean;
  onCancelCloudInsightFetch: () => void;
  onClearCloudInsightSelection: () => void;
  onCloudInsightExcelExport: () => void;
  canCloudInsightExcelExport: boolean;
};

export default function NcpResourceToolbar({
  mode,
  requiresVpc,
  regionCode,
  availableRegionOptions,
  onChangeRegion,
  vpcNo,
  vpcList,
  onChangeVpcNo,
  acgOptions,
  selectedAcgRuleAcgNo,
  onChangeSelectedAcgRuleAcgNo,
  selectedAcgRuleDirection,
  onChangeSelectedAcgRuleDirection,
  onRefresh,
  isRefreshing,
  searchScope,
  searchScopeOptions,
  onChangeSearchScope,
  query,
  searchPlaceholder,
  onChangeQuery,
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
  onOpenCloudInsightServerSelect,
  canOpenCloudInsightServerSelect,
  onCloudInsightFetch,
  canCloudInsightFetch,
  onCancelCloudInsightFetch,
  onClearCloudInsightSelection,
  onCloudInsightExcelExport,
  canCloudInsightExcelExport,
}: Props) {
  const regionOptions = availableRegionOptions.length === 0
    ? [{ value: regionCode, label: "리전 정보를 불러오는 중" }]
    : availableRegionOptions;
  const vpcOptions = vpcList.length === 0
    ? [{ value: "", label: "VPC 없음" }]
    : vpcList.map((vpc) => ({ value: vpc.vpcNo, label: vpc.vpcName }));
  const acgSelectOptions = acgOptions.length === 0
    ? [{ value: "", label: "ACG 없음" }]
    : acgOptions;
  const directionOptions = [
    { value: "INBND", label: "Inbound" },
    { value: "OTBND", label: "Outbound" },
  ];

  return (
    <section className="network-resource-page__toolbar">
      <div
        className={`network-resource-page__ncp-controls${
          mode === "cloud-insight" ? " network-resource-page__ncp-controls--cloud-insight" : ""
        }`}
      >
        {mode === "cloud-insight" ? (
          <CloudInsightToolbar
            regionCode={regionCode}
            availableRegionOptions={availableRegionOptions}
            onChangeRegion={onChangeRegion}
            vpcNo={vpcNo}
            vpcList={vpcList}
            onChangeVpcNo={onChangeVpcNo}
            insightDate={insightDate}
            onChangeInsightDate={onChangeInsightDate}
            insightStartTime={insightStartTime}
            insightEndTime={insightEndTime}
            onChangeInsightStartTime={onChangeInsightStartTime}
            onChangeInsightEndTime={onChangeInsightEndTime}
            insightIncludeVm={insightIncludeVm}
            insightIncludeCdb={insightIncludeCdb}
            onChangeInsightIncludeVm={onChangeInsightIncludeVm}
            onChangeInsightIncludeCdb={onChangeInsightIncludeCdb}
            selectedInsightServerCount={selectedInsightServerCount}
            cloudInsightServerOptionsCount={cloudInsightServerOptionsCount}
            isCloudInsightServerLoading={isCloudInsightServerLoading}
            isCloudInsightQueryRunning={isCloudInsightQueryRunning}
            cloudInsightProgressText={cloudInsightProgressText}
            onOpenServerSelect={onOpenCloudInsightServerSelect}
            canOpenServerSelect={canOpenCloudInsightServerSelect}
            onFetch={onCloudInsightFetch}
            canFetch={canCloudInsightFetch}
            onCancelFetch={onCancelCloudInsightFetch}
            onClearServerSelection={onClearCloudInsightSelection}
            onExcelExport={onCloudInsightExcelExport}
            canExcelExport={canCloudInsightExcelExport}
          />
        ) : (
          <>
            <div className="resource-page__control">
              <CustomSelect
                size="sm"
                className="resource-page__select"
                ariaLabel="리전 선택"
                value={regionCode}
                options={regionOptions}
                onChange={onChangeRegion}
                disabled={availableRegionOptions.length <= 1}
              />
            </div>
            {requiresVpc ? (
              <div className="resource-page__control">
                <CustomSelect
                  size="sm"
                  className="resource-page__select"
                  ariaLabel="VPC 선택"
                  value={vpcNo}
                  options={vpcOptions}
                  onChange={onChangeVpcNo}
                  disabled={!vpcList.length}
                />
              </div>
            ) : null}
            {mode === "acg-rule" ? (
              <div className="resource-page__control resource-page__control--acg-rule-acg">
                <CustomSelect
                  size="sm"
                  className="resource-page__select"
                  ariaLabel="ACG 선택"
                  value={selectedAcgRuleAcgNo}
                  options={acgSelectOptions}
                  onChange={onChangeSelectedAcgRuleAcgNo}
                  disabled={!acgOptions.length}
                />
              </div>
            ) : null}
            {mode === "acg-rule" ? (
              <div className="resource-page__control">
                <CustomSelect
                  size="sm"
                  className="resource-page__select"
                  ariaLabel="규칙 방향"
                  value={selectedAcgRuleDirection}
                  options={directionOptions}
                  onChange={(value) => onChangeSelectedAcgRuleDirection(value as NcpAcgRuleDirection)}
                />
              </div>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="network-resource-page__refresh-btn"
              onClick={onRefresh}
              loading={isRefreshing}
            >
              <span
                className="material-symbols-outlined network-resource-page__refresh-btn-icon"
                aria-hidden
              >
                autorenew
              </span>
              <span>{isRefreshing ? "조회 중..." : "새로 고침"}</span>
            </Button>
          </>
        )}
      </div>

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
            placeholder={searchPlaceholder}
            value={query}
            onChange={(e) => onChangeQuery(e.target.value)}
          />
        </div>
      </section>
    </section>
  );
}
