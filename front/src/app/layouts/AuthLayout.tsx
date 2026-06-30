import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import { clearLogoutInProgress } from "../../shared/lib/storage";
import "./AuthLayout.css";

export default function AuthLayout() {
  useEffect(() => {
    clearLogoutInProgress();
  }, []);

  return (
    <div className="auth-layout">
      <Outlet />
    </div>
  );
}
