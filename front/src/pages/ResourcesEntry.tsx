import { useSearchParams } from "react-router-dom";
import AccountResourcesPage from "./AccountResourcesPage";
import ResourceCatalogPage from "./ResourceCatalogPage";

/**
 * /resources entry: with no `mode` query param show the service catalog
 * (the "리소스 관리" landing); with a mode, show that service's resource table.
 */
export default function ResourcesEntry() {
  const [params] = useSearchParams();
  const mode = params.get("mode");
  if (!mode) return <ResourceCatalogPage />;
  return <AccountResourcesPage />;
}
