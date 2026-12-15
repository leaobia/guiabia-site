"use client";

import Link from "next/link";
import Icon from "../recrutadora/icons";
import {
  bothPricesLabel,
  dateEyebrow,
  dateParts,
  firstStart,
  formatEventDate,
  formatSessionDate,
  googleCalendarUrl,
  hasCard,
  icsContent,
  isFree,
  isProgramEvent,
  isSoldOut,
  type CalendarEvent,
  type PaymentMethod,
  type EventFormat,
  type EventSession,
  type PublicEvent,
} from "@/lib/eventos/api";

type ArtProps = { url: string | null; startsAt: string; format?: EventFormat; size?: "card" | "big" | "thumb" };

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
export function EventArt({ url, startsAt, size = "card" }: ArtProps) {
  if (url) {
    const loading = size === "big" ? "eager" : "lazy";
    // Miniatura: recorte quadrado. Nos demais, a arte aparece inteira (sem cortar texto nem rostos),
    // e a sobra é preenchida com a própria arte desfocada, seja qual for o formato do banner.
    if (size === "thumb") {
      return (
        <div className="ev-art thumb">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" loading={loading} />
        </div>
      );
    }
    return (
      <div className={`ev-art ${size} banner`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="ev-art-blur" src={url} alt="" aria-hidden="true" loading={loading} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="ev-art-img" src={url} alt="" loading={loading} />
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
    </div>
  );
}

/**
 * "QUA, 16 DEZ · 19H00" em roxo, acima do título. Só quando o evento tem banner próprio:
 * a arte padrão da Bia já mostra a data, e ela não deve aparecer repetida.
 */
export const Eyebrow = ({ startsAt, bannerUrl }: { startsAt: string; bannerUrl: string | null }) =>
  bannerUrl ? <p className="ev-eyebrow">{dateEyebrow(startsAt)}</p> : null;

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

/** Preço. Programa: "a partir de" o menor preço público (o priceCents do programa já é esse). */
export const Price = ({ event }: { event: PublicEvent }) =>
  isProgramEvent(event) && !isFree(event) ? (
    <strong className="ev-price">
      <small className="ev-price-from">a partir de</small> {event.priceFormatted}
    </strong>
  ) : (
    <strong className="ev-price">{isFree(event) ? "Gratuito" : event.priceFormatted}</strong>
  );

type CardPriced = {
  priceCents: number;
  priceFormatted: string;
  cardPriceCents?: number | null;
  cardPriceFormatted?: string | null;
  cardMaxInstallments?: number;
};

/** "R$ 149,90 no Pix · R$ 164,90 no cartão, até 12x com acréscimo" (só quando há preço no cartão). */
export const BothPrices = ({ item }: { item: CardPriced }) => <p className="ev-both-prices">{bothPricesLabel(item)}</p>;

/** Escolha entre Pix e cartão de crédito, com o preço de cada um. */
export function PayMethodPicker({
  item,
  value,
  onChange,
}: {
  item: CardPriced;
  value: PaymentMethod;
  onChange: (m: PaymentMethod) => void;
}) {
  const n = item.cardMaxInstallments ?? 1;
  return (
    <fieldset className="ev-choice">
      <legend>Forma de pagamento</legend>
      <label className={`ev-option compact${value === "pix" ? " on" : ""}`}>
        <input type="radio" name="ev-method" value="pix" checked={value === "pix"} onChange={() => onChange("pix")} />
        <span className="ev-option-body">
          <span className="ev-option-top">
            <strong>Pix</strong>
            <b>{item.priceFormatted}</b>
          </span>
          <span className="ev-option-text">Na hora, no app do seu banco</span>
        </span>
      </label>
      <label className={`ev-option compact${value === "card" ? " on" : ""}`}>
        <input type="radio" name="ev-method" value="card" checked={value === "card"} onChange={() => onChange("card")} />
        <span className="ev-option-body">
          <span className="ev-option-top">
            <strong>Cartão de crédito</strong>
            <b>{item.cardPriceFormatted}</b>
          </span>
          <span className="ev-option-text">{n > 1 ? `À vista ou em até ${n}x, com acréscimo do parcelamento` : "À vista"}</span>
        </span>
      </label>
    </fieldset>
  );
}

/** "3 encontros" (só programa). */
export const SessionsCount = ({ event }: { event: PublicEvent }) =>
  isProgramEvent(event) ? (
    <p className="ev-card-format">
      <Icon name="calendar" size={16} /> {event.sessions!.length === 1 ? "1 encontro" : `${event.sessions!.length} encontros`}
    </p>
  ) : null;

/** Lista dos encontros com data e horário (Brasília). Os que já passaram ficam apagados. */
export function SessionList({ sessions, now = Date.now(), total }: { sessions: EventSession[]; now?: number; total?: number }) {
  const count = total ?? sessions.length;
  return (
    <ol className="ev-sessions">
      {sessions.map((s) => {
        const done = Date.parse(s.endsAt) <= now;
        return (
          <li key={s.id} className={done ? "done" : undefined}>
            <span className="ev-session-n" aria-hidden="true">
              {s.position}
            </span>
            <span>
              <strong>
                Encontro {s.position}
                {count > 1 ? ` de ${count}` : ""}
              </strong>
              <span>{formatSessionDate(s.startsAt, s.endsAt)}</span>
              {done ? <small>Já aconteceu</small> : s.rescheduledAt ? <small className="ev-moved">Data alterada</small> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Selo das vagas gratuitas do BIA Pro (só quando o evento reserva vagas Pro). */
export const ProSeal = ({ event }: { event: PublicEvent }) =>
  event.proSeats > 0 ? (
    <p className="ev-pro">
      <Icon name="sparkle" size={16} /> Assinante BIA Pro tem vaga gratuita pelo app
    </p>
  ) : null;

/** "com Fulana", só quando a mentora vem preenchida. */
export const Mentor = ({ name, className = "ev-mentor" }: { name?: string | null; className?: string }) =>
  name?.trim() ? (
    <p className={className}>
      <Icon name="users" size={16} /> com <strong>{name.trim()}</strong>
    </p>
  ) : null;

/** Formato com ícone: "Online" ou "Presencial · local". */
export const FormatLine = ({ format, location }: { format: EventFormat; location: string | null }) => (
  <p className="ev-card-format">
    {format === "online" ? <Icon name="laptop" size={16} /> : <Icon name="pin" size={16} />}
    {format === "online" ? "Online" : `Presencial${location ? ` · ${location}` : ""}`}
  </p>
);

/**
 * Card da vitrine. "wide": card grande e horizontal no computador (1 ou 2 eventos), com a data por
 * extenso ao lado da arte. No celular os dois são verticais.
 */
export function EventCard({ event, wide = false }: { event: PublicEvent; wide?: boolean }) {
  const off = !event.salesOpen || isSoldOut(event);
  // Programa: a data do 1º encontro
  const startsAt = firstStart(event);
  const program = isProgramEvent(event);
  return (
    <Link href={`/eventos/${encodeURIComponent(event.id)}`} className={`ev-card rp-card${wide ? " wide" : ""}${off ? " off" : ""}`}>
      <EventArt url={event.bannerUrl} startsAt={startsAt} format={event.format} />
      <div className="ev-card-body">
        <Eyebrow startsAt={startsAt} bannerUrl={event.bannerUrl} />
        <h2>{event.title}</h2>
        <Mentor name={event.mentorName} />
        {wide && (
          <p className="ev-card-date">
            <Icon name="calendar" size={16} />
            <span>
              {program && "1º encontro: "}
              {formatEventDate(startsAt)} <small>(horário de Brasília)</small>
            </span>
          </p>
        )}
        <SessionsCount event={event} />
        <FormatLine format={event.format} location={event.location} />
        <div className="ev-card-foot">
          <Price event={event} />
          <Seats event={event} />
        </div>
        {hasCard(event) && (
          <p className="ev-card-line">
            {program ? `ou a partir de ${event.cardPriceFormatted} no cartão` : `ou ${event.cardPriceFormatted} no cartão`}
          </p>
        )}
        <span className="rp-btn secondary block ev-card-cta">
          Ver detalhes <Icon name="arrowRight" size={18} />
        </span>
      </div>
    </Link>
  );
}

/** "Adicionar à agenda": Google Agenda (link) ou arquivo .ics gerado aqui mesmo. */
export function AddToCalendar({ event }: { event: CalendarEvent | CalendarEvent[] }) {
  const items = Array.isArray(event) ? event : [event];
  // Vários encontros: o Google Agenda abre um por vez (o próximo); o .ics leva todos
  const next = items.find((i) => Date.parse(i.endsAt ?? i.startsAt) > Date.now()) ?? items[0];
  const many = items.length > 1;
  const downloadIcs = () => {
    const blob = new Blob([icsContent(items)], { type: "text/calendar;charset=utf-8" });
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
        <a href={googleCalendarUrl(next)} target="_blank" rel="noopener noreferrer">
          {many ? "Google Agenda (próximo encontro)" : "Google Agenda"}
        </a>
        <button type="button" onClick={downloadIcs}>
          {many ? "Todos os encontros: iPhone, Outlook e outras (.ics)" : "iPhone, Outlook e outras (.ics)"}
        </button>
      </div>
    </details>
  );
}
