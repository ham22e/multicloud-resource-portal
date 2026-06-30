import { type ChangeEvent, useEffect, useMemo, useState, type FormEvent } from "react";
import type {
  CreateNcpServerPayload,
  NcpAccessControlGroup,
  NcpSubnet,
  NcpVpc,
} from "../types";
import Button from "../../../shared/components/ui/Button";
import CustomSelect from "../../../shared/components/ui/CustomSelect";
import Input from "../../../shared/components/ui/Input";
import "./ResourceCreateModal.css";

type Props = {
  open: boolean;
  regionCode: string;
  vpcs: NcpVpc[];
  subnets: NcpSubnet[];
  accessGroups: NcpAccessControlGroup[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateNcpServerPayload) => Promise<void> | void;
};

type FormState = {
  vpcNo: string;
  subnetName: string;
  aclName: string;
  serverName: string;
  os: string;
  cpu: string;
  memory: string;
  diskSize: string;
  privateIp: string;
  loginKey: string;
  initScriptName: string;
  useASpec: boolean;
  publicIp: "O" | "X";
};

const emptyState: FormState = {
  vpcNo: "",
  subnetName: "",
  aclName: "",
  serverName: "",
  os: "",
  cpu: "4",
  memory: "4",
  diskSize: "50",
  privateIp: "0.0.0.0",
  loginKey: "",
  initScriptName: "",
  useASpec: true,
  publicIp: "O",
};

function toNumber(v: string) {
  const n = Number(v);
  if (!Number.isFinite(n) || Number.isNaN(n)) return 0;
  return Math.floor(n);
}

export default function ResourceCreateModal({
  open,
  regionCode,
  vpcs,
  subnets,
  accessGroups,
  isSubmitting,
  onClose,
  onSubmit,
}: Props) {
  const [state, setState] = useState<FormState>(emptyState);
  const [error, setError] = useState("");

  const vpcOptions = useMemo(
    () => vpcs.map((v) => ({ value: v.vpcNo, label: `${v.vpcName} (${v.vpcNo})` })),
    [vpcs]
  );
  const subnetOptions = useMemo(
    () => subnets.map((s) => ({ value: s.subnetName, label: `${s.subnetName} (${s.subnetNo})` })),
    [subnets]
  );
  const aclOptions = useMemo(
    () => accessGroups.map((a) => ({ value: a.accessControlGroupName, label: a.accessControlGroupName })),
    [accessGroups]
  );
  const selectedVpcName = useMemo(() => {
    const found = vpcs.find((v) => v.vpcNo === state.vpcNo);
    return found?.vpcName ?? "";
  }, [state.vpcNo, vpcs]);

  useEffect(() => {
    if (!open) {
      setState(emptyState);
      setError("");
      return;
    }

    setState((prev) => {
      const hasVpc = vpcOptions.some((o) => o.value === prev.vpcNo);
      if (hasVpc) return prev;
      return {
        ...prev,
        vpcNo: vpcOptions[0]?.value ?? "",
      };
    });
  }, [open, vpcOptions]);

  useEffect(() => {
    if (!open) return;

    if (!state.subnetName && subnetOptions[0]) {
      setState((prev) => ({ ...prev, subnetName: subnetOptions[0].value }));
      return;
    }

    const exists = subnetOptions.some((o) => o.value === state.subnetName);
    if (!exists && subnetOptions[0]) {
      setState((prev) => ({ ...prev, subnetName: subnetOptions[0].value }));
    }
  }, [open, state.subnetName, subnetOptions]);

  useEffect(() => {
    if (!open) return;

    if (!state.aclName && aclOptions[0]) {
      setState((prev) => ({ ...prev, aclName: aclOptions[0].value }));
      return;
    }

    const exists = aclOptions.some((o) => o.value === state.aclName);
    if (!exists && aclOptions[0]) {
      setState((prev) => ({ ...prev, aclName: aclOptions[0].value }));
    }
  }, [open, state.aclName, aclOptions]);

  if (!open) return null;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setState((prev) => ({ ...prev, [key]: value }));
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!state.vpcNo.trim() || !selectedVpcName) {
      setError("VPC를 선택해 주세요.");
      return;
    }
    if (!state.subnetName.trim()) {
      setError("Subnet를 선택해 주세요.");
      return;
    }
    if (!state.aclName.trim()) {
      setError("ACG(1)를 선택해 주세요.");
      return;
    }
    if (!state.serverName.trim()) {
      setError("서버명을 입력해 주세요.");
      return;
    }
    if (!state.os.trim()) {
      setError("OS를 입력해 주세요.");
      return;
    }
    if (!state.loginKey.trim()) {
      setError("로그인 키명을 입력해 주세요.");
      return;
    }

    const payload: CreateNcpServerPayload = {
      regionCode: regionCode,
      vpcName: selectedVpcName,
      subnetName: state.subnetName,
      networkInterface_1_accessControlGroupNoList_1: state.aclName,
      serverName: state.serverName,
      os: state.os,
      vCPU: toNumber(state.cpu),
      memory: toNumber(state.memory),
      useASpec: state.useASpec,
      blockStorageMappingList_1_blockStorageSize: toNumber(state.diskSize),
      networkInterface_1_ip: state.privateIp,
      associateWithPublicIp: state.publicIp,
      loginKeyName: state.loginKey,
      initScriptName: state.initScriptName || null,
    };

    if (payload.vCPU <= 0 || payload.memory <= 0 || payload.blockStorageMappingList_1_blockStorageSize <= 0) {
      setError("vCPU, Memory, OS Disk Size는 1 이상이어야 합니다.");
      return;
    }
    if (!state.privateIp.trim()) {
      setError("사설 IP를 입력해 주세요.");
      return;
    }

    void onSubmit(payload);
  }

  return (
    <div className="resource-create-modal">
      <div className="resource-create-modal__backdrop" onClick={onClose} />
      <div className="resource-create-modal__sheet-wrap">
        <div className="resource-create-modal__sheet">
          <header className="resource-create-modal__header">
            <h2 className="resource-create-modal__title">Server 생성</h2>
            <button type="button" className="resource-create-modal__close" onClick={onClose} aria-label="close">
              <span className="material-symbols-outlined">close</span>
            </button>
          </header>

          <form onSubmit={handleSubmit} className="resource-create-modal__form">
            <section className="resource-create-modal__section">
              <h3 className="resource-create-modal__section-title">연결 설정</h3>
              <div className="resource-create-modal__field">
                <label>Region Code</label>
                <Input value={regionCode} disabled />
              </div>
              <label className="resource-create-modal__field">
                <span className="resource-create-modal__label">VPC</span>
                <CustomSelect
                  size="md"
                  className="resource-create-modal__select"
                  ariaLabel="VPC 선택"
                  value={state.vpcNo}
                  onChange={(value) => update("vpcNo", value)}
                  options={[{ value: "", label: "선택" }, ...vpcOptions]}
                />
              </label>
              <label className="resource-create-modal__field">
                <span className="resource-create-modal__label">Subnet</span>
                <CustomSelect
                  size="md"
                  className="resource-create-modal__select"
                  ariaLabel="Subnet 선택"
                  value={state.subnetName}
                  onChange={(value) => update("subnetName", value)}
                  options={[{ value: "", label: "선택" }, ...subnetOptions]}
                />
              </label>
              <label className="resource-create-modal__field">
                <span className="resource-create-modal__label">ACG (1)</span>
                <CustomSelect
                  size="md"
                  className="resource-create-modal__select"
                  ariaLabel="ACG 선택"
                  value={state.aclName}
                  onChange={(value) => update("aclName", value)}
                  options={[{ value: "", label: "선택" }, ...aclOptions]}
                />
              </label>
            </section>

            <section className="resource-create-modal__section">
              <h3 className="resource-create-modal__section-title">기본 설정</h3>
              <label className="resource-create-modal__field">
                <span className="resource-create-modal__label">Server Alias</span>
                <Input
                  placeholder="예: prod-web-01"
                  value={state.serverName}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => update("serverName", e.target.value)}
                />
              </label>
              <label className="resource-create-modal__field">
                <span className="resource-create-modal__label">OS</span>
                <Input
                  placeholder="예: ubuntu-20.04"
                  value={state.os}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => update("os", e.target.value)}
                />
              </label>
              <div className="resource-create-modal__split">
                <label className="resource-create-modal__field">
                  <span className="resource-create-modal__label">vCPU</span>
                  <Input
                    value={state.cpu}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => update("cpu", e.target.value)}
                    inputMode="numeric"
                  />
                </label>
                <label className="resource-create-modal__field">
                  <span className="resource-create-modal__label">Memory (GB)</span>
                  <Input
                    value={state.memory}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => update("memory", e.target.value)}
                    inputMode="numeric"
                  />
                </label>
                <label className="resource-create-modal__field">
                  <span className="resource-create-modal__label">OS Disk (GB)</span>
                  <Input
                    value={state.diskSize}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => update("diskSize", e.target.value)}
                    inputMode="numeric"
                  />
                </label>
              </div>
            </section>

            <section className="resource-create-modal__section">
              <h3 className="resource-create-modal__section-title">네트워크/보안</h3>
              <label className="resource-create-modal__field">
                <span className="resource-create-modal__label">Private IP</span>
                <Input
                  value={state.privateIp}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => update("privateIp", e.target.value)}
                  placeholder="예: 10.0.0.10"
                />
              </label>
              <label className="resource-create-modal__field">
                <span className="resource-create-modal__label">Login Key Name</span>
                <Input
                  value={state.loginKey}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => update("loginKey", e.target.value)}
                />
              </label>
              <label className="resource-create-modal__field">
                <span className="resource-create-modal__label">Init Script (optional)</span>
                <Input
                  value={state.initScriptName}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => update("initScriptName", e.target.value)}
                  placeholder="init.sh"
                />
              </label>

              <div className="resource-create-modal__switches">
                <label className="resource-create-modal__toggle">
                  <input
                    checked={state.useASpec}
                    onChange={(e) => update("useASpec", e.target.checked)}
                    type="checkbox"
                  />
                  <span>A-spec 사용</span>
                </label>
                <label className="resource-create-modal__toggle">
                  <input
                    checked={state.publicIp === "O"}
                    onChange={(e) => update("publicIp", e.target.checked ? "O" : "X")}
                    type="checkbox"
                  />
                  <span>Public IP 연결</span>
                </label>
              </div>
            </section>

            {error ? <p className="resource-create-modal__error">{error}</p> : null}

            <div className="resource-create-modal__actions">
              <Button type="button" variant="ghost" onClick={onClose}>
                취소
              </Button>
              <Button type="submit" loading={isSubmitting} disabled={isSubmitting}>
                {isSubmitting ? "생성 중..." : "Create Resource"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
