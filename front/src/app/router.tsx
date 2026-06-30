import { Navigate, createBrowserRouter } from "react-router-dom";
import AuthLayout from "./layouts/AuthLayout";
import AppLayout from "./layouts/AppLayout";
import AdminLayout from "./layouts/AdminLayout";
import LoginPage from "../pages/LoginPage";
import RegisterPage from "../pages/RegisterPage";
import DashboardPage from "../pages/DashboardPage";
import FirewallRulesPage from "../pages/FirewallRulesPage";
import ResourcesEntry from "../pages/ResourcesEntry";
import KtResourcesPage from "../pages/KtResourcesPage";
import AdminPage from "../pages/AdminPage";
import AdminSettingsPage from "../pages/AdminSettingsPage";

const ROUTER_BASENAME =
  import.meta.env.BASE_URL === "/"
    ? "/"
    : import.meta.env.BASE_URL.replace(/\/$/, "");

export const router = createBrowserRouter(
  [
    {
      element: <AuthLayout />,
      children: [
        { path: "/login", element: <LoginPage /> },
        { path: "/register", element: <RegisterPage /> },
      ],
    },
    {
      element: <AppLayout />,
      children: [
        { path: "/", element: <Navigate to="/login" replace /> },
        { path: "/accounts", element: <DashboardPage /> },
        { path: "/firewall/rules", element: <FirewallRulesPage /> },
        { path: "/resources", element: <ResourcesEntry /> },
        { path: "/resources/kt", element: <KtResourcesPage /> },
      ],
    },
    {
      element: <AdminLayout />,
      children: [
        { path: "/admin", element: <AdminPage /> },
        { path: "/admin/settings", element: <AdminSettingsPage /> },
      ],
    },
  ],
  {
    basename: ROUTER_BASENAME,
  }
);
