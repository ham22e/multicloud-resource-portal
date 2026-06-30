import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";

export function useQueryState() {
  const nav = useNavigate();
  const loc = useLocation();

  const params = useMemo(() => new URLSearchParams(loc.search), [loc.search]);

  function get(key: string, fallback = "") {
    return params.get(key) ?? fallback;
  }

  function set(next: Record<string, string | number | null | undefined>, opts?: { replace?: boolean }) {
    const p = new URLSearchParams(loc.search);

    Object.entries(next).forEach(([k, v]) => {
      if (v === null || v === undefined || v === "") p.delete(k);
      else p.set(k, String(v));
    });

    const qs = p.toString();
    nav(`${loc.pathname}${qs ? `?${qs}` : ""}`, { replace: opts?.replace ?? true });
  }

  return { get, set, params };
}
