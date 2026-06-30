export type StatusKind = "running" | "stopped" | "pending" | "error" | "unknown";

export function normalizeStatusText(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFKC")
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9가-힣]/g, "")
    .trim();
}

export function getStatusKind(value: unknown): StatusKind {
  const text = normalizeStatusText(value);

  if (!text) return "unknown";

  if (
    text.includes("detached") ||
    text.includes("detachedstatus") ||
    text.includes("분리") ||
    text.includes("미연결") ||
    text.includes("연결안됨") ||
    text.includes("unattached") ||
    text.includes("해제")
  ) {
    return "stopped";
  }

  if (
    text.includes("attached") ||
    text.includes("연결됨") ||
    text.includes("mount") ||
    text.includes("attachedstatus")
  ) {
    return "running";
  }

  if (
    text.includes("notrun") ||
    text.includes("notrunning") ||
    text.includes("운영중아님") ||
    text.includes("정지") ||
    text.includes("중지") ||
    text.includes("중단") ||
    text.includes("중지됨") ||
    text.includes("비활성") ||
    text.includes("휴지") ||
    text.includes("stop") ||
    text.includes("stopped") ||
    text.includes("pause") ||
    text.includes("down") ||
    text.includes("halt") ||
    text.includes("suspend") ||
    text.includes("terminated") ||
    text.includes("off") ||
    text.includes("disabled") ||
    text.includes("inactive") ||
    text.includes("offline") ||
    text.includes("shutoff")
  ) {
    return "stopped";
  }

  if (
    text.includes("creating") ||
    text.includes("pending") ||
    text.includes("provision") ||
    text.includes("init") ||
    text.includes("config") ||
    text.includes("scheduling") ||
    text.includes("provisioning") ||
    text.includes("build") ||
    text.includes("reboot") ||
    text.includes("resize") ||
    text.includes("migrating")
  ) {
    return "pending";
  }

  if (
    text.includes("fail") ||
    text.includes("error") ||
    text.includes("alert") ||
    text.includes("delete") ||
    text.includes("failed") ||
    text.includes("fault")
  ) {
    return "error";
  }

  if (
    text === "run" ||
    text.includes("run상태") ||
    text.includes("runningstatus") ||
    text.includes("run_") ||
    text.includes("running") ||
    text.includes("runn") ||
    text.includes("활성") ||
    text.includes("가동") ||
    text.includes("active") ||
    text.includes("normal") ||
    text.includes("online") ||
    text.includes("inservice") ||
    text.includes("available") ||
    text === "up" ||
    text.includes("운영중") ||
    text.includes("정상")
  ) {
    return "running";
  }

  return "unknown";
}
