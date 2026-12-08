import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/Footer";
import "../recrutadora/portal.css";
import "./certificados.css";

export const metadata: Metadata = {
  title: "Validar certificado | GuiaBia",
  description: "Confira se um certificado de curso ou evento do GuiaBia é autêntico.",
  robots: { index: false, follow: false },
};

export default function CertificadosLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="rp cert">
      <header className="rp-top">
        <div className="wrap">
          <Link href="/" className="rp-brand">
            <img src="/logo.svg" alt="" width={38} height={38} />
            <span>
              GuiaBia
              <small>Certificados</small>
            </span>
          </Link>
        </div>
      </header>
      <main className="rp-main">{children}</main>
      <div className="wrap">
        <Footer />
      </div>
    </div>
  );
}
