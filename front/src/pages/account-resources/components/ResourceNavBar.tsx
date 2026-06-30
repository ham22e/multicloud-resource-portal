import type { CdbEngine, ResourceMode } from "../../../shared/constants/resourceConfig";
import ResourceTypeSwitcher from "./ResourceTypeSwitcher";
import ResourceFavoritesBar from "./ResourceFavoritesBar";

type Props = {
  mode: ResourceMode;
  cdbEngine: CdbEngine;
  regionCode?: string;
  vpcNo?: string;
  vpcName?: string;
};

/**
 * 리소스 테이블 화면의 내비 바 — 타입 전환 스위처 + 즐겨찾기 칩을 한 줄로 묶는다.
 * AccountResourcesPage 헤더와 상태 롤업 사이에 sibling으로 삽입된다.
 */
export default function ResourceNavBar({ mode, cdbEngine, regionCode, vpcNo, vpcName }: Props) {
  return (
    <div className="network-resource-page__nav-bar">
      <ResourceTypeSwitcher mode={mode} cdbEngine={cdbEngine} regionCode={regionCode} vpcNo={vpcNo} />
      <ResourceFavoritesBar
        mode={mode}
        cdbEngine={cdbEngine}
        regionCode={regionCode}
        vpcNo={vpcNo}
        vpcName={vpcName}
      />
    </div>
  );
}
