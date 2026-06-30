import { useState } from "react";
import type { CdbEngine, ResourceMode } from "../../../shared/constants/resourceConfig";

type Params = {
  parsedMode: ResourceMode;
  parsedCdbEngine: CdbEngine;
  parsedRegionCode: string;
  normalizedAccountRegion: string;
  savedRegionCode?: string;
  activeAccountRegion?: string;
  savedVpcNo?: string;
  parsedVpcNo: string;
};

export default function useNcpPageRouteState({
  parsedMode,
  parsedCdbEngine,
  parsedRegionCode,
  normalizedAccountRegion,
  savedRegionCode,
  activeAccountRegion,
  savedVpcNo,
  parsedVpcNo,
}: Params) {
  const [mode, setMode] = useState<ResourceMode>(parsedMode);
  const [cdbEngine, setCdbEngine] = useState<CdbEngine>(parsedCdbEngine);
  const [regionCode, setRegionCode] = useState<string>(
    parsedRegionCode || normalizedAccountRegion || savedRegionCode || activeAccountRegion || "KR",
  );
  const [vpcNo, setVpcNo] = useState(parsedVpcNo || savedVpcNo || "");

  return {
    mode,
    setMode,
    cdbEngine,
    setCdbEngine,
    regionCode,
    setRegionCode,
    vpcNo,
    setVpcNo,
  };
}
