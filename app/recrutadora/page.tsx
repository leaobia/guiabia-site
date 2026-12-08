"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, formatCents, type WebPlan } from "@/lib/recrutadora/api";
import Avatar from "@/components/Avatar";
import Footer from "@/components/Footer";
import FounderBanner, { FOUNDER_FREE, FounderStrip, useFounderActive } from "./FounderBanner";
import Icon, { type IconName } from "./icons";
import { BILLING, LOGIN, nextStep, usePortal } from "./PortalProvider";
import { Brand } from "./ui";

const SIGNUP = "/recrutadora/cadastro";

const BENEFITS: { icon: IconName; tone: string; title: string; text: string }[] = [
  {
    icon: "heart",
    tone: "coral",
    title: "Vagas para mulheres",
    text: "Sua vaga aparece no app GuiaBia, no celular de mulheres que buscam trabalho, recolocação ou um novo começo.",
  },
  {
    icon: "sparkle",
    tone: "",
    title: "Vagas grátis todo mês",
    text: "Publique vagas grátis todo mês, sem cartão de crédito. Precisa de mais? Com o BIA Pro, é sem limite.",
  },
  {
    icon: "users",
    tone: "ok",
    title: "Candidatas organizadas",
    text: "Veja o currículo de cada candidata e marque quem foi analisada, pré-selecionada ou contratada.",
  },
  {
    icon: "badge",
    tone: "ok",
    title: "Vagas afirmativas",
    text: "Marque se a vaga é para mães, mulheres 50+, PCD ou em transição de carreira, e ela chega a quem você quer contratar.",
  },
  {
    icon: "camera",
    tone: "coral",
    title: "Publique em minutos",
    text: "Já tem a vaga pronta numa imagem ou num texto? Envie e o formulário é preenchido para você só revisar e publicar.",
  },
  {
    icon: "pin",
    tone: "",
    title: "Endereço no mapa",
    text: "Vaga presencial ou híbrida vai com o endereço marcado no mapa, para as candidatas saberem onde fica.",
  },
];

const FREE_PLAN = [
  "Vagas grátis todo mês (renovam no dia 1º)",
  "Sem cartão de crédito",
  "Candidatas e currículos organizados por vaga",
  "Vagas afirmativas e endereço no mapa",
];

const PRO_PLAN = [
  "Vagas sem limite, todo mês",
  "Vagas em destaque, no topo da lista",
  "Link externo e WhatsApp na vaga",
  "Tudo o que o plano grátis tem",
  "Cancele quando quiser",
];

/** Preço do BIA Pro vindo da API (nunca fixo no site): mensal e anual, com o anual em valor por mês. */
function ProPrice({ plans }: { plans: WebPlan[] | null }) {
  const monthly = plans?.find((p) => p.tier === "monthly");
  const annual = plans?.find((p) => p.tier === "annual");
  if (!monthly && !annual) return null;
  const perMonth = annual && annual.frequencyMonths > 0 ? Math.round(annual.priceCents / annual.frequencyMonths) : null;
  return (
    <div className="rp-offer-price">
      {perMonth && monthly && perMonth < monthly.priceCents ? (
        <>
          <p>
            <span>a partir de</span> <strong>{formatCents(perMonth)}</strong>
            <span>/mês</span>
          </p>
          <small>
            no plano anual ({annual!.priceFormatted}). No mensal, {monthly.priceFormatted}.
          </small>
        </>
      ) : (
        <p>
          <strong>{(monthly ?? annual)!.priceFormatted}</strong>
        </p>
      )}
    </div>
  );
}

const FAQ: { q: string; a: string }[] = [
  {
    q: "É grátis mesmo?",
    a: "Sim. Toda conta publica vagas grátis todo mês, sem cartão de crédito. Você só paga se quiser publicar vagas sem limite, com o BIA Pro.",
  },
  {
    q: "Quantas vagas grátis posso publicar?",
    a: "A quantidade do mês aparece no portal, junto com quantas você já usou. A cota renova no dia 1º de cada mês. Vaga apagada continua contando.",
  },
  {
    q: "Quem vê a minha vaga?",
    a: "As mulheres que usam o app GuiaBia. Elas se candidatam pelo app, e você recebe o currículo de cada uma aqui no portal.",
  },
  {
    q: "Posso usar a mesma conta do app?",
    a: "Pode. Entre com o mesmo e-mail e senha que você usa no app GuiaBia.",
  },
  {
    q: "E se eu assinar o BIA Pro?",
    a: "Você publica vagas sem limite. A assinatura renova sozinha ao fim de cada período, e você cancela quando quiser.",
  },
];

const Checklist = ({ items }: { items: string[] }) => (
  <ul className="rp-checklist">
    {items.map((item) => (
      <li key={item}>
        <span className="ico" aria-hidden="true">
          <Icon name="check" size={16} />
        </span>
        {item}
      </li>
    ))}
  </ul>
);

export default function Apresentacao() {
  const { status, user, profile } = usePortal("public");
  const loggedIn = status === "ready";
  const cta = loggedIn ? nextStep(user, profile) : SIGNUP;
  const ctaLabel = loggedIn ? "Ir para o portal" : "Começar";
  const ctaLong = loggedIn ? "Ir para o portal" : "Criar conta grátis";
  const founder = useFounderActive();
  const [plans, setPlans] = useState<WebPlan[] | null>(null);
  useEffect(() => {
    api.webPlans().then(setPlans, () => {});
  }, []);
  // Quem já é recrutadora vai direto para a assinatura; as demais criam a conta antes
  const proHref = loggedIn && profile?.isRecruiter ? BILLING : cta;
  const benefits = founder
    ? BENEFITS.map((b) =>
        b.title === "Vagas grátis todo mês"
          ? { ...b, title: "12 meses de vagas ilimitadas", text: "Recrutadoras Fundadoras que se cadastram até 31/01/2027 publicam vagas sem limite por 12 meses, sem cartão. Depois, seguem com as vagas grátis do mês." }
          : b
      )
    : BENEFITS;

  return (
    <>
      <FounderStrip href={cta} />
      <header className="rp-top">
        <div className="wrap">
          <Brand />
          <nav className="rp-nav" aria-label="Acesso">
            {!loggedIn && <Link href={LOGIN}>Entrar</Link>}
            <Link href={cta} className="rp-btn small">
              {ctaLabel}
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="rp-landing-hero">
          <div className="wrap">
            <div>
              <span className="rp-eyebrow">
                <Icon name="briefcase" size={16} /> Para empresas e recrutadoras
              </span>
              <h1>
                Contrate mulheres <em>incríveis</em> pelo GuiaBia.
              </h1>
              <p className="lead">
                Publique vagas grátis todo mês, sem cartão. Sua vaga chega a mulheres que estão buscando trabalho
                agora, e cada candidata fica organizada num só lugar.
              </p>
              <div className="rp-row">
                <Link className="rp-btn coral" href={cta}>
                  {ctaLong} <Icon name="arrowRight" size={18} />
                </Link>
                {!loggedIn && (
                  <Link className="rp-btn ghost" href={LOGIN}>
                    Já tenho conta
                  </Link>
                )}
              </div>
              <ul className="rp-hero-checks">
                <li><Icon name="check" size={16} /> Vagas grátis todo mês</li>
                <li><Icon name="check" size={16} /> Sem cartão de crédito</li>
                <li><Icon name="check" size={16} /> Mesma conta do app</li>
              </ul>
            </div>

            <div className="rp-hero-art" aria-hidden="true">
              <Avatar size={150} state="greeting" float />
              <div className="rp-app-card">
                <div className="rp-row" style={{ flexWrap: "nowrap" }}>
                  <span className="rp-app-logo">A</span>
                  <div>
                    <h4>Assistente administrativa</h4>
                    <p className="rp-muted">Sua empresa</p>
                  </div>
                </div>
                <div className="rp-row" style={{ gap: 6 }}>
                  <span className="rp-pill"><Icon name="laptop" size={14} /> Híbrido</span>
                  <span className="rp-pill"><Icon name="pin" size={14} /> São Paulo, SP</span>
                  <span className="rp-badge coral">Mães</span>
                </div>
                <span className="rp-app-btn">Quero me candidatar</span>
              </div>
            </div>
          </div>
        </section>

        <section className="rp-founder-section">
          <div className="wrap">
            <FounderBanner />
          </div>
        </section>

        <section className="rp-section">
          <div className="wrap rp-stack lg">
            <h2>Por que publicar no GuiaBia?</h2>
            <div className="rp-grid three">
              {benefits.map((b) => (
                <article key={b.title} className={`rp-card rp-benefit ${b.tone}`}>
                  <span className="ico"><Icon name={b.icon} size={26} /></span>
                  <h3>{b.title}</h3>
                  <p className="rp-muted">{b.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="rp-section rp-offers-section" aria-labelledby="planos">
          <div className="wrap rp-stack lg">
            <div className="rp-stack" style={{ gap: 8 }}>
              <h2 id="planos">Comece grátis. Assine só se precisar.</h2>
              <p className="rp-muted rp-section-lead">Sem pegadinha: o plano grátis não vira assinatura sozinho.</p>
            </div>
            <div className="rp-grid two rp-offers">
              <article className="rp-card rp-offer">
                <span className="rp-pill">Grátis</span>
                <h3>Para começar e para quem contrata de vez em quando</h3>
                <Checklist items={FREE_PLAN} />
                <Link className="rp-btn coral" href={cta}>
                  {ctaLong} <Icon name="arrowRight" size={18} />
                </Link>
              </article>
              <article className="rp-card rp-offer pro">
                <span className="rp-pill">BIA Pro</span>
                <h3>Para quem contrata sempre e quer ser vista primeiro</h3>
                <ProPrice plans={plans} />
                <Checklist items={PRO_PLAN} />
                <Link className="rp-btn light" href={proHref}>
                  Quero o BIA Pro <Icon name="arrowRight" size={18} />
                </Link>
                <p className="rp-offer-note">
                  {loggedIn && profile?.isRecruiter
                    ? "Assine pelo portal, com cartão de crédito. A renovação é automática e você cancela quando quiser."
                    : "Crie sua conta e assine em seguida, pelo portal. A renovação é automática e você cancela quando quiser."}
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="rp-section" style={{ paddingTop: 0 }}>
          <div className="wrap rp-stack lg">
            <h2>Como funciona</h2>
            <ol className="rp-howto">
              <li>
                <h3>Crie sua conta</h3>
                <p className="rp-muted">Use seu e-mail ou a mesma conta do app. Depois, confirme o e-mail com um código.</p>
              </li>
              <li>
                <h3>Publique a vaga</h3>
                <p className="rp-muted">
                  Em dois passos, com a prévia de como ela aparece no app. Se já tiver a vaga em imagem ou texto, o
                  formulário é preenchido para você.
                </p>
              </li>
              <li>
                <h3>Receba candidatas</h3>
                <p className="rp-muted">Veja os currículos e atualize a situação de cada candidatura.</p>
              </li>
            </ol>
            <div>
              <Link className="rp-btn" href={cta}>
                {ctaLong} <Icon name="arrowRight" size={18} />
              </Link>
            </div>
          </div>
        </section>

        <section className="rp-section" style={{ paddingTop: 0 }} aria-labelledby="duvidas">
          <div className="wrap rp-stack lg">
            <h2 id="duvidas">Perguntas frequentes</h2>
            <div className="rp-faq">
              {FAQ.map(({ q, a }) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="rp-section" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="rp-cta-band">
              <Avatar size={96} state="thinking" dot={false} />
              <h2>Sua próxima contratação pode estar no GuiaBia.</h2>
              <p>
                {founder
                  ? `${FOUNDER_FREE}: cadastre-se até 31/01/2027 e publique sem limite.`
                  : "Crie sua conta grátis e publique sua primeira vaga hoje. Sem cartão de crédito."}
              </p>
              <Link className="rp-btn coral" href={cta}>
                {ctaLong} <Icon name="arrowRight" size={18} />
              </Link>
            </div>
          </div>
        </section>
      </main>
      <div className="wrap">
        <Footer />
      </div>
    </>
  );
}
