import type { Metadata } from "next";
import "../recrutadora/portal.css";
import "./parceira.css";
import PartnerShell from "./PartnerShell";

// Página da parceira: endereço enviado direto a ela, fora do menu e dos buscadores
export const metadata: Metadata = {
  title: "Área da Parceira | GuiaBia",
  description: "Validação dos códigos do Clube de Benefícios Bia PRO.",
  robots: { index: false, follow: false },
};

export default function ParceiraLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="rp pc">
      <PartnerShell>{children}</PartnerShell>
    </div>
  );
}
