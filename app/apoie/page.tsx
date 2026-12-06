import Link from "next/link";
import type { Metadata } from "next";
import QRCode from "qrcode";
import Avatar from "@/components/Avatar";
import Footer from "@/components/Footer";
import { pixCode } from "@/lib/pix";
import { siteConfig } from "@/site.config";
import CopyButton from "@/components/CopyButton";

// Doação só no site: esta página não é linkada no app nem nas páginas que o app abre.

export const metadata: Metadata = {
  title: "Apoie o GuiaBia",
  description: "Ajude a manter o GuiaBia no ar com um Pix de qualquer valor.",
};

const code = pixCode(siteConfig.pix);

export default async function Apoie() {
  const qr = await QRCode.toString(code, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#2d0f52", light: "#ffffff" },
  });

  return (
    <main>
      <div className="hero">
        <div className="wrap">
          <div className="top">
            <Link href="/" className="top-home">
              <img src="/logo.svg" alt="" width={38} height={38} />Bia
            </Link>
          </div>
          <div className="support-hero">
            <Avatar size={120} state="greeting" float />
            <h1>Apoie o GuiaBia</h1>
            <p className="lead">
              O GuiaBia é um projeto independente que acolhe, orienta e conecta mulheres a segurança, estudo, trabalho e
              uma rede de apoio. Seu Pix, de qualquer valor, ajuda a manter o app no ar e a criar novas melhorias.
            </p>
          </div>
        </div>
      </div>

      <section className="block">
        <div className="wrap support-grid">
          <div className="support-card">
            <h2>Apoie com Pix</h2>
            <div className="support-qr" role="img" aria-label="QR Code do Pix para apoiar o GuiaBia" dangerouslySetInnerHTML={{ __html: qr }} />
            <p className="muted">Abra o app do seu banco, escolha pagar com Pix e aponte a câmera para o QR Code. Você escolhe o valor.</p>
            <CopyButton text={code} label="Copiar código Pix" />
            <div className="support-key">
              <span>Ou use a chave Pix (e-mail)</span>
              <b>{siteConfig.pix.key}</b>
              <CopyButton text={siteConfig.pix.key} label="Copiar chave" ghost />
            </div>
          </div>

          <div className="support-info">
            <h3>Para onde vai o seu apoio</h3>
            <ul>
              <li>Servidores e serviços que mantêm o app funcionando.</li>
              <li>Novas funcionalidades e melhorias pedidas pela comunidade.</li>
              <li>Divulgação para que mais mulheres conheçam a Bia.</li>
            </ul>
            <h3>Bom saber</h3>
            <ul>
              <li>
                O Pix cai na conta de <b>Bianca Pereira Leão</b>, fundadora que mantém o GuiaBia. Esse é o nome que aparece
                no seu banco.
              </li>
              <li>O GuiaBia é um projeto de pessoa física, não é ONG. O apoio é voluntário e não gera recibo para dedução no imposto.</li>
              <li>Apoiar é opcional: tudo o que é gratuito no app continua gratuito.</li>
            </ul>
            <p className="muted">
              Dúvidas? Escreva para <a href={`mailto:${siteConfig.contactEmail}`}>{siteConfig.contactEmail}</a>.
            </p>
          </div>
        </div>
      </section>

      <div className="wrap"><Footer support /></div>
    </main>
  );
}
