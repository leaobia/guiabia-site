"use client";

import Link from "next/link";
import Icon from "../recrutadora/icons";
import { formatEventDate, isFree, isSoldOut, type EventFormat, type PublicEvent } from "@/lib/eventos/api";

/** Banner do evento (ou um fundo roxo com o título, quando não tem imagem). */
export function Banner({ url, title, big = false }: { url: string | null; title: string; big?: boolean }) {
  return (
    <div className={`ev-banner${big ? " big" : ""}`}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading={big ? "eager" : "lazy"} />
      ) : (
        <span aria-hidden="true">{title}</span>
      )}
    </div>
  );
}

/** Data (Brasília) e formato/local do evento. */
export function EventFacts({ startsAt, format, location }: { startsAt: string; format: EventFormat; location: string | null }) {
  return (
    <div className="rp-meta ev-facts">
      <span>
        <Icon name="calendar" size={18} />
        <span>
          {formatEventDate(startsAt)} <small>(horário de Brasília)</small>
        </span>
      </span>
      <span>
        {format === "online" ? (
          <>
            <Icon name="laptop" size={18} /> Online
          </>
        ) : (
          <>
            <Icon name="pin" size={18} /> Presencial{location ? `: ${location}` : ""}
          </>
        )}
      </span>
    </div>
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
      <Icon name="sparkle" size={18} /> Assinante BIA Pro tem vaga gratuita pelo app
    </p>
  ) : null;

export function EventCard({ event }: { event: PublicEvent }) {
  return (
    <Link href={`/eventos/${encodeURIComponent(event.id)}`} className="ev-card rp-card">
      <Banner url={event.bannerUrl} title={event.title} />
      <div className="rp-stack ev-card-body">
        <h2>{event.title}</h2>
        <EventFacts startsAt={event.startsAt} format={event.format} location={event.location} />
        <div className="rp-between">
          <Price event={event} />
          <Seats event={event} />
        </div>
        <ProSeal event={event} />
        <span className="ev-more">
          Ver detalhes <Icon name="arrowRight" size={18} />
        </span>
      </div>
    </Link>
  );
}
