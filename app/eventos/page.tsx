"use client";

import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { eventsApi, errorText, isSoldOut, type PublicEvent } from "@/lib/eventos/api";
import { siteConfig } from "@/site.config";
import Icon from "../recrutadora/icons";
import { ErrorMessage, Loading } from "../recrutadora/ui";
import { EventCard } from "./parts";
import PaymentReturn from "./PaymentReturn";

// Abertos primeiro (pela data); esgotados e encerrados no fim
const open = (e: PublicEvent) => e.salesOpen && !isSoldOut(e);
const order = (a: PublicEvent, b: PublicEvent) =>
  open(a) !== open(b) ? (open(a) ? -1 : 1) : Date.parse(a.startsAt) - Date.parse(b.startsAt);

/** Pétalas da flor da Bia, para o fundo do topo. */
const Petals = ({ className }: { className: string }) => (
  <svg className={className} viewBox="-30 -30 60 60" aria-hidden="true" fill="currentColor">
    <circle cx="0" cy="-12" r="9" /><circle cx="11.5" cy="-3.7" r="9" /><circle cx="7" cy="9.7" r="9" /><circle cx="-7" cy="9.7" r="9" /><circle cx="-11.5" cy="-3.7" r="9" />
  </svg>
);

const STEPS = [
  { icon: "calendar", title: "Escolha o evento", text: "Veja a data, o formato e as vagas de cada mentoria." },
  { icon: "money", title: "Pague com Pix ou cartão", text: "Pix na hora, no app do seu banco, ou cartão de crédito pelo Mercado Pago." },
  { icon: "mail", title: "Receba o link no dia", text: "O acesso chega por e-mail e fica guardado em Meus eventos." },
] as const;

export default function Eventos() {
  // Volta do pagamento com cartão (Mercado Pago): /eventos?registration={id}
  const [cardReturn, setCardReturn] = useState<{ id: string; mp: string | null } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const id = q.get("registration");
    if (id) setCardReturn({ id, mp: q.get("collection_status") ?? q.get("status") });
  }, []);
  if (cardReturn) return <PaymentReturn registrationId={cardReturn.id} mpStatus={cardReturn.mp} />;
  return <Vitrine />;
}

function Vitrine() {
  const [events, setEvents] = useState<PublicEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    eventsApi
      .list()
      .then((list) => {
        setError(null);
        setEvents([...list].sort(order));
      })
      .catch((err) => setError(errorText(err)));
  useEffect(() => {
    void load();
  }, []);

  // Com 1 ou 2 eventos, cards grandes e horizontais (no computador); com 3 ou mais, a grade
  const wide = !!events && events.length > 0 && events.length <= 2;
  const hasPro = !!events?.some((e) => e.proSeats > 0);

  return (
    <div className="ev-page">
      <header className="ev-band">
        <Petals className="ev-band-petals a" />
        <Petals className="ev-band-petals b" />
        <div className="ev-band-text">
          <span className="ev-band-tag">
            <Icon name="sparkle" size={16} /> Eventos GuiaBia
          </span>
          <h1>Eventos para você crescer</h1>
          <p>Mentorias ao vivo com quem entende do assunto, para você dar o próximo passo na carreira e nos negócios.</p>
        </div>
      </header>

      {error ? (
        <div className="rp-stack">
          <ErrorMessage error={error} />
          <div>
            <button type="button" className="rp-btn secondary" onClick={load}>
              Tentar de novo
            </button>
          </div>
        </div>
      ) : !events ? (
        <Loading />
      ) : events.length === 0 ? (
        <div className="rp-card ev-empty">
          <Avatar size={96} state="greeting" dot={false} />
          <h2>Os próximos eventos estão sendo preparados com carinho 💜</h2>
          <p>Quando as inscrições abrirem, elas aparecem aqui. Siga o GuiaBia no Instagram para saber assim que sair a data.</p>
          <a className="rp-btn" href={siteConfig.instagramUrl} target="_blank" rel="noopener noreferrer">
            <Icon name="instagram" size={18} /> Seguir no Instagram
          </a>
        </div>
      ) : (
        <>
          {hasPro && (
            <p className="ev-pro-strip">
              <Icon name="sparkle" size={18} /> Assinante BIA Pro tem vaga gratuita pelo app
            </p>
          )}
          <div className={wide ? "ev-wide-list" : "ev-grid"}>
            {events.map((e) => (
              <EventCard key={e.id} event={e} wide={wide} />
            ))}
          </div>
        </>
      )}

      <section className="ev-how" aria-labelledby="ev-how-title">
        <h2 id="ev-how-title">Como funciona</h2>
        <ol>
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="ev-how-icon" aria-hidden="true">
                <Icon name={s.icon} size={24} />
              </span>
              <span className="ev-how-n">Passo {i + 1}</span>
              <strong>{s.title}</strong>
              <span>{s.text}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
