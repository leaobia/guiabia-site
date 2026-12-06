"use client";

import Link from "next/link";
import Icon from "../recrutadora/icons";
import {
  dateEyebrow,
  dateParts,
  formatEventDate,
  googleCalendarUrl,
  icsContent,
  isFree,
  isSoldOut,
  type EventFormat,
  type PublicEvent,
} from "@/lib/eventos/api";

type ArtProps = { url: string | null; startsAt: string; format: EventFormat; size?: "card" | "big" | "thumb" };

/** Pétalas da flor da Bia (as mesmas da página inicial), para o fundo da arte. */
const Petals = ({ className }: { className: string }) => (
  <svg className={className} viewBox="-30 -30 60 60" aria-hidden="true" fill="currentColor">
    <circle cx="0" cy="-12" r="9" /><circle cx="11.5" cy="-3.7" r="9" /><circle cx="7" cy="9.7" r="9" /><circle cx="-7" cy="9.7" r="9" /><circle cx="-11.5" cy="-3.7" r="9" />
  </svg>
);

/**
 * Imagem do evento. Sem banner, uma arte da Bia: gradiente da marca, pétalas, a flor do logo e a
 * data em destaque (horário de Brasília), sem repetir o título.
 */
export function EventArt({ url, startsAt, format, size = "card" }: ArtProps) {
  if (url) {
    return (
      <div className={`ev-art ${size}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" loading={size === "big" ? "eager" : "lazy"} />
      </div>
    );
  }
  const p = dateParts(startsAt);
  return (
    <div className={`ev-art ${size} placeholder`} aria-hidden="true">
      <Petals className="ev-art-petals a" />
      <Petals className="ev-art-petals b" />
      <img className="ev-art-logo" src="/logo.svg" alt="" width={34} height={34} />
      {p && (
        <div className="ev-art-date">
          <span className="ev-art-cal">
            <b>{p.day}</b>
            <small>{p.month}</small>
          </span>
          {size !== "thumb" && (
            <span className="ev-art-when">
              <strong>{p.weekday}</strong>
              <span>{p.time}</span>
            </span>
          )}
        </div>
      )}
      {size !== "thumb" && <span className="ev-art-format">{format === "online" ? "Online" : "Presencial"}</span>}
    </div>
  );
}

/** "QUA, 16 DEZ · 19H00" em roxo, acima do título. */
export const Eyebrow = ({ startsAt }: { startsAt: string }) => <p className="ev-eyebrow">{dateEyebrow(startsAt)}</p>;

/** Data completa (Brasília) e formato/local do evento. */
export function EventFacts({ startsAt, format, location }: { startsAt: string; format: EventFormat; location: string | null }) {
  return (
    <ul className="ev-facts">
      <li>
        <Icon name="calendar" size={18} />
        <span>
          {formatEventDate(startsAt)} <small>(horário de Brasília)</small>
        </span>
      </li>
      <li>
        {format === "online" ? <Icon name="laptop" size={18} /> : <Icon name="pin" size={18} />}
        <span>{format === "online" ? "Online, com link enviado por e-mail" : `Presencial${location ? `: ${location}` : ""}`}</span>
      </li>
    </ul>
  );
}

/** "Restam X vagas", "Esgotado" ou "Inscrições encerradas". */
export function Seats({ event }: { event: PublicEvent }) {
  if (!event.salesOpen) return <span className="rp-badge closed">Inscrições encerradas</span>;
  if (isSoldOut(event)) return <span className="rp-badge ev-soldout">Esgotado</span>;
  const n = event.paidSeatsAvailable;
  return <span className={`rp-badge${n <= 5 ? " ev-few" : ""}`}>{n === 1 ? "Resta 1 vaga" : `Restam ${n} vagas`}</span>;
}

export const Price = ({ event }: { event: PublicEvent }) => (
  <strong className="ev-price">{isFree(event) ? "Gratuito" : event.priceFormatted}</strong>
);

/** Selo das vagas gratuitas do BIA Pro (só quando o evento reserva vagas Pro). */
export const ProSeal = ({ event }: { event: PublicEvent }) =>
  event.proSeats > 0 ? (
    <p className="ev-pro">
      <Icon name="sparkle" size={16} /> Assinante BIA Pro tem vaga gratuita pelo app
    </p>
  ) : null;

export function EventCard({ event }: { event: PublicEvent }) {
  const off = !event.salesOpen || isSoldOut(event);
  return (
    <Link href={`/eventos/${encodeURIComponent(event.id)}`} className={`ev-card rp-card${off ? " off" : ""}`}>
      <EventArt url={event.bannerUrl} startsAt={event.startsAt} format={event.format} />
      <div className="ev-card-body">
        <Eyebrow startsAt={event.startsAt} />
        <h2>{event.title}</h2>
        <p className="ev-card-format">
          {event.format === "online" ? <Icon name="laptop" size={16} /> : <Icon name="pin" size={16} />}
          {event.format === "online" ? "Online" : `Presencial${event.location ? ` · ${event.location}` : ""}`}
        </p>
        <div className="ev-card-foot">
          <Price event={event} />
          <Seats event={event} />
        </div>
        <ProSeal event={event} />
      </div>
    </Link>
  );
}

/** "Adicionar à agenda": Google Agenda (link) ou arquivo .ics gerado aqui mesmo. */
export function AddToCalendar({
  event,
}: {
  event: { id: string; title: string; startsAt: string; endsAt: string | null; format: EventFormat; location: string | null };
}) {
  const downloadIcs = () => {
    const blob = new Blob([icsContent(event)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "evento-guiabia.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <details className="ev-cal">
      <summary className="rp-btn secondary block">
        <Icon name="calendar" size={18} /> Adicionar à agenda
      </summary>
      <div className="ev-cal-menu">
        <a href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer">
          Google Agenda
        </a>
        <button type="button" onClick={downloadIcs}>
          iPhone, Outlook e outras (.ics)
        </button>
      </div>
    </details>
  );
}
