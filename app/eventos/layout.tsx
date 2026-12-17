import type { Metadata } from "next";
import Footer from "@/components/Footer";
import "../recrutadora/portal.css";
import AccountProvider from "./AccountProvider";
import "./eventos.css";
import Shell from "./Shell";

export const metadata: Metadata = {
  title: "Eventos | GuiaBia",
  description: "Mentorias e encontros do GuiaBia para mulheres. Garanta sua vaga com Pix ou cartão.",
};

export default function EventosLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="rp ev">
      <AccountProvider>
        <Shell>{children}</Shell>
      </AccountProvider>
      <div className="wrap">
        <Footer />
      </div>
    </div>
  );
}
