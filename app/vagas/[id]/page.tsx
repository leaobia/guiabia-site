import type { Metadata } from "next";
import Avatar from "@/components/Avatar";
import Footer from "@/components/Footer";
import { siteConfig } from "@/site.config";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Vaga compartilhada no app Guia BIA",
    description: "Abra este link no celular com o app Guia BIA instalado para ver a vaga.",
    robots: { index: false },
  };
}

export default async function Vaga({ params }: Props) {
  const { id } = await params;
  const appLink = `bia://vagas/${encodeURIComponent(id)}`;
  return (
    <main>
      <div className="final" style={{ minHeight: "80vh", display: "grid", alignItems: "center" }}>
        <div className="wrap">
          <Avatar size={150} state="greeting" float />
          <h2>Essa vaga está no app Guia BIA.</h2>
          <p style={{ margin: 0, color: "var(--glow)", maxWidth: "40ch" }}>Se o app estiver instalado neste celular, toque no botão para abrir a vaga.</p>
          <div className="ctas">
            <a className="btn" href={appLink}>Abrir no app Guia BIA</a>
            <a className="btn ghost" href={siteConfig.playStoreUrl}>Baixar na Google Play</a>
          </div>
          <p style={{ margin: 0, color: "var(--glow)", maxWidth: "40ch", fontSize: ".95rem" }}>Ainda não tem o app? Baixe na Google Play e depois abra este link de novo para ver a vaga.</p>
        </div>
      </div>
      <div className="wrap"><Footer /></div>
    </main>
  );
}
