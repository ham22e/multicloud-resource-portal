import Guard from "../../shared/components/Guard";
import AppShell from "../../shared/components/patterns/AppShell";

export default function AppLayout() {
  return (
    <Guard>
      <AppShell />
    </Guard>
  );
}
