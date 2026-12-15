"use client";

// Página de um programa (evento com vários encontros): encontros, tipos de inscrição e compra.
// O evento comum (um encontro só) continua no EventDetail, sem passar por aqui.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  cancelPolicy,
  firstStart,
  formatEventDate,
  formatShortDate,
  cardLabel,
  hasCard,
  offersOnSale,
  programBuyable,
  seatsLabel,
  type EventOffer,
  type OfferSession,
  type PaymentMethod,
  type PublicEvent,
  type Registration,
} from "@/lib/eventos/api";
import Icon from "../../recrutadora/icons";
import { EVENTS, MY_EVENTS, paymentPath } from "../AccountProvider";
import { EventArt, Eyebrow, Mentor, PayMethodPicker, Price, ProSeal, SessionList } from "../parts";

type Props = {
  event: PublicEvent;
  /** Inscrições ativas (Pix pendente ou confirmadas) da pessoa logada neste programa. */
  regs: Registration[];
  signedIn: boolean;
};

/** Por que um encontro do avulso não pode ser escolhido (null = pode). */
function sessionBlock(s: OfferSession, owned: Set<string>, now: number) {
  if (owned.has(s.sessionId)) return "Você já tem vaga";
  if (!s.salesOpen) return Date.parse(s.startsAt) <= now ? "Já aconteceu" : "Inscrições encerradas";
  if (s.seatsAvailable <= 0) return "Esgotado";
  return null;
}

export default function ProgramDetail({ event, regs, signedIn }: Props) {
  const [now] = useState(() => Date.now());
  const sessions = event.sessions ?? [];
  const offers = offersOnSale(event);

  const packageReg = regs.find((r) => r.status === "confirmed" && !r.session);
  const sessionRegs = regs.filter((r) => r.status === "confirmed" && r.session);
  const pendingRegs = regs.filter((r) => r.status === "pending");
  const owned = new Set(sessionRegs.map((r) => r.session!.id));

  /** Por que um tipo de inscrição não pode ser escolhido (null = pode). */
  const offerBlock = (o: EventOffer) => {
    if (o.scope === "program") {
      if (sessionRegs.length) return "Você já tem um encontro avulso";
      return o.seatsAvailable <= 0 ? "Esgotado" : null;
    }
    return (o.sessions ?? []).some((s) => !sessionBlock(s, owned, now)) ? null : "Sem encontros disponíveis";
  };
  const firstOpenSession = (o: EventOffer) => (o.sessions ?? []).find((s) => !sessionBlock(s, owned, now))?.sessionId ?? null;

  const [offerId, setOfferId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("pix");
  // Escolha atual, ou a primeira opção disponível
  const offer = offers.find((o) => o.id === offerId && !offerBlock(o)) ?? offers.find((o) => !offerBlock(o)) ?? null;
  const offerSessions = offer?.scope === "session" ? offer.sessions ?? [] : [];
  const chosenSession =
    offer?.scope === "session"
      ? offerSessions.find((s) => s.sessionId === sessionId && !sessionBlock(s, owned, now))?.sessionId ?? firstOpenSession(offer)
      : null;
  const ready = !!offer && (offer.scope === "program" || !!chosenSession);
  // Cartão só quando o tipo de inscrição escolhido tem preço no cartão; sem isso, Pix
  const offerCard = hasCard(offer);
  const useCard = offerCard && method === "card";

  const buyable = !packageReg && programBuyable(event) && offers.some((o) => !offerBlock(o));
  const hasPackage = (event.offers ?? []).some((o) => o.scope === "program");

  // Barra fixa (celular): some enquanto o quadro de inscrição está na tela
  const boxRef = useRef<HTMLDivElement>(null);
  const [boxVisible, setBoxVisible] = useState(false);
  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setBoxVisible(entry.isIntersecting), { threshold: 0.3 });
    io.observe(box);
    return () => io.disconnect();
  }, []);

  const startsAt = firstStart(event);
  const lastEnd = sessions.length ? sessions[sessions.length - 1].endsAt : null;

  const mine = (
    <>
      {packageReg && (
        <div className="rp-stack" style={{ gap: 12 }}>
          <p className="ev-ok-line" role="status">
            <Icon name="check" size={20} /> Sua vaga está garantida{packageReg.offer ? ` (${packageReg.offer.name})` : ""}!
          </p>
          <Link className="rp-btn block secondary" href={MY_EVENTS}>
            Ver em Meus eventos
          </Link>
        </div>
      )}
      {!packageReg &&
        sessionRegs.map((r) => (
          <p key={r.id} className="ev-ok-line" role="status">
            <Icon name="check" size={20} /> Você já tem vaga no encontro {r.session!.position}
          </p>
        ))}
      {!packageReg &&
        pendingRegs.map((r) => (
          <div key={r.id} className="rp-stack" style={{ gap: 10 }}>
            <p className="ev-wait-line" role="status">
              {r.paymentMethod === "card" ? "Seu pagamento com cartão" : "Seu Pix"}{" "}
              {r.offer ? `(${r.offer.name}${r.session ? `, encontro ${r.session.position}` : ""})` : ""}{" "}
              {r.paymentMethod === "card" ? "ainda não foi concluído." : "está aguardando pagamento."}
            </p>
            <Link
              className="rp-btn block coral"
              href={paymentPath(event.id, { offerId: r.offer?.id, sessionId: r.session?.id, paymentMethod: r.paymentMethod })}
            >
              Continuar pagamento
            </Link>
          </div>
        ))}
    </>
  );

  let picker: React.ReactNode = null;
  if (!packageReg && buyable) {
    const free = offer?.priceCents === 0;
    picker = (
      <div className="ev-offers">
        <fieldset className="ev-choice">
          <legend>Tipo de inscrição</legend>
          {offers.map((o) => {
            const block = offerBlock(o);
            const checked = offer?.id === o.id;
            return (
              <label key={o.id} className={`ev-option${checked ? " on" : ""}${block ? " off" : ""}`}>
                <input
                  type="radio"
                  name="ev-offer"
                  value={o.id}
                  checked={checked}
                  disabled={!!block}
                  onChange={() => {
                    setOfferId(o.id);
                    setSessionId(null);
                  }}
                />
                <span className="ev-option-body">
                  <span className="ev-option-top">
                    <strong>{o.name}</strong>
                    <b>{o.priceCents === 0 ? "Gratuito" : o.priceFormatted}</b>
                  </span>
                  <span className="ev-option-text">
                    {o.scope === "program"
                      ? `${sessions.length === 1 ? "O encontro" : `Os ${sessions.length} encontros`}, com certificado`
                      : "Um encontro à sua escolha, sem certificado"}
                  </span>
                  {hasCard(o) && <span className="ev-option-text ev-card-line">ou {cardLabel(o)}</span>}
                  {o.inviteOnly && (
                    <span className="ev-option-tag">
                      <Icon name="mail" size={14} /> Convite para o seu e-mail
                    </span>
                  )}
                  {o.scope === "program" && o.salesCloseAt && (
                    <small>Venda do pacote até {formatShortDate(o.salesCloseAt)} (Brasília)</small>
                  )}
                  {block ? (
                    <span className="rp-badge closed">{block}</span>
                  ) : o.scope === "program" ? (
                    <span className={`rp-badge${o.seatsAvailable <= 5 ? " ev-few" : ""}`}>{seatsLabel(o.seatsAvailable)}</span>
                  ) : null}
                </span>
              </label>
            );
          })}
        </fieldset>

        {offer?.scope === "session" && (
          <fieldset className="ev-choice">
            <legend>Escolha o encontro</legend>
            {offerSessions.map((s) => {
              const block = sessionBlock(s, owned, now);
              const checked = chosenSession === s.sessionId;
              return (
                <label key={s.sessionId} className={`ev-option compact${checked ? " on" : ""}${block ? " off" : ""}`}>
                  <input
                    type="radio"
                    name="ev-session"
                    value={s.sessionId}
                    checked={checked}
                    disabled={!!block}
                    onChange={() => setSessionId(s.sessionId)}
                  />
                  <span className="ev-option-body">
                    <span className="ev-option-top">
                      <strong>Encontro {s.position}</strong>
                      {block ? (
                        <span className="rp-badge closed">{block}</span>
                      ) : (
                        <span className={`rp-badge${s.seatsAvailable <= 5 ? " ev-few" : ""}`}>{seatsLabel(s.seatsAvailable)}</span>
                      )}
                    </span>
                    <span className="ev-option-text">{formatEventDate(s.startsAt)}</span>
                  </span>
                </label>
              );
            })}
          </fieldset>
        )}

        {ready && offerCard && <PayMethodPicker item={offer!} value={method} onChange={setMethod} />}

        {ready ? (
          <Link
            className="rp-btn block coral ev-buy"
            href={paymentPath(event.id, { offerId: offer!.id, sessionId: chosenSession, paymentMethod: useCard ? "card" : null })}
          >
            {free ? <Icon name="check" size={20} /> : <Icon name="money" size={20} />}{" "}
            {free
              ? "Garantir minha vaga"
              : useCard
                ? `Pagar com cartão · ${offer!.cardPriceFormatted}`
                : `Comprar com Pix · ${offer!.priceFormatted}`}
          </Link>
        ) : (
          <button type="button" className="rp-btn block coral ev-buy" disabled>
            Escolha uma opção
          </button>
        )}
        {offer?.requiresClearance && (
          <p className="ev-hint">
            <Icon name="lock" size={16} /> Depois da compra, a mentora libera a sua inscrição. O link de acesso chega depois da liberação.
          </p>
        )}
        {offer && offer.priceCents > 0 && !useCard && (
          <p className="ev-hint">
            <Icon name="phone" size={16} /> Pagamento por Pix, no app do seu banco. A vaga é confirmada assim que o Pix é pago.
          </p>
        )}
        {useCard && (
          <p className="ev-hint">
            <Icon name="lock" size={16} /> Você paga no Mercado Pago, em ambiente seguro, e volta para cá. A vaga é confirmada assim que o
            cartão é aprovado.
          </p>
        )}
        {!signedIn && (
          <p className="ev-hint">
            <Icon name="mail" size={16} /> Recebeu convite para um pacote especial? Entre com o e-mail convidado para ver a opção.
          </p>
        )}
      </div>
    );
  } else if (!packageReg && sessionRegs.length === 0 && pendingRegs.length === 0) {
    const anyOpen = offers.length > 0;
    picker = (
      <p className="ev-closed-line" role="status">
        {anyOpen ? "Esgotado: as vagas deste programa acabaram." : "As inscrições para este programa estão encerradas."}
      </p>
    );
  }

  return (
    <article className={`ev-detail${buyable ? " has-bar" : ""}`}>
      <Link href={EVENTS} className="rp-back">
        <Icon name="arrowLeft" size={18} /> Todos os eventos
      </Link>
      <EventArt url={event.bannerUrl} startsAt={startsAt} format={event.format} size="big" />

      <div className="ev-detail-grid">
        <div className="ev-detail-main">
          <Eyebrow startsAt={startsAt} bannerUrl={event.bannerUrl} />
          <h1>{event.title}</h1>
          <Mentor name={event.mentorName} className="ev-mentor big" />
          <ul className="ev-facts">
            <li>
              <Icon name="calendar" size={18} />
              <span>
                {sessions.length === 1 ? "1 encontro" : `${sessions.length} encontros`}
                {lastEnd && sessions.length > 1
                  ? `, de ${formatShortDate(startsAt).replace(/ às .*/, "")} a ${formatShortDate(lastEnd).replace(/ às .*/, "")}`
                  : ""}{" "}
                <small>(horário de Brasília)</small>
              </span>
            </li>
            <li>
              {event.format === "online" ? <Icon name="laptop" size={18} /> : <Icon name="pin" size={18} />}
              <span>
                {event.format === "online"
                  ? "Online, com o link de cada encontro enviado por e-mail"
                  : `Presencial${event.location ? `: ${event.location}` : ""}`}
              </span>
            </li>
          </ul>

          <section className="ev-about">
            <h2>Encontros</h2>
            <SessionList sessions={sessions} now={now} />
          </section>
          <section className="ev-about">
            <h2>Sobre o programa</h2>
            <p className="rp-pre">{event.description}</p>
          </section>
        </div>

        <aside className="rp-card ev-buybox" aria-label="Inscrição" id="inscricao">
          <div className="ev-card-foot">
            <Price event={event} />
          </div>
          <div ref={boxRef} className="rp-stack" style={{ gap: 12 }}>
            {mine}
            {picker}
          </div>
          {hasPackage && (
            <p className="ev-hint">
              <Icon name="badge" size={16} /> O certificado é só para quem compra o pacote. O encontro avulso não dá certificado.
            </p>
          )}
          <ProSeal event={event} />
          <div className="ev-policy">
            <h2>Política de cancelamento</h2>
            <p>{cancelPolicy(event)}</p>
          </div>
        </aside>
      </div>

      {buyable && (
        <div className={`ev-bar${boxVisible ? " hide" : ""}`} role="region" aria-label="Inscrição" inert={boxVisible}>
          <div>
            <Price event={event} />
            <small>{sessions.length === 1 ? "1 encontro" : `${sessions.length} encontros`}</small>
          </div>
          <a className="rp-btn block coral ev-buy" href="#inscricao">
            Ver opções de inscrição
          </a>
        </div>
      )}
    </article>
  );
}
