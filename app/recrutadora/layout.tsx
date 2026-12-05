import type { Metadata } from "next";
import PortalProvider from "./PortalProvider";
import "./portal.css";

export const metadata: Metadata = {
  title: "Portal da Recrutadora | GuiaBia",
  description: "Publique vagas para mulheres e acompanhe as candidatas no GuiaBia.",
  robots: { index: false },
};

export default function RecrutadoraLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="rp">
      <PortalProvider>{children}</PortalProvider>
    </div>
  );
}
