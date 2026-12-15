"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import {
  CANCEL_POLICY,
  canBuy,
  errorCode,
  errorText,
  eventsApi,
  hasCard,
  isFree,
  isProgramEvent,
  isSoldOut,
  type PaymentMethod,
  type PublicEvent,
  type Registration,
} from "@/lib/eventos/api";
import Icon from "../../recrutadora/icons";
import { Loading } from "../../recrutadora/ui";
import { EVENTS, MY_EVENTS, paymentPath, useAccount } from "../AccountProvider";
import { BothPrices, EventArt, EventFacts, Eyebrow, Mentor, PayMethodPicker, Price, ProSeal, Seats } from "../parts";
import ProgramDetail from "./ProgramDetail";

export default function EventDetail({ id }: { id: string }) {
  const { status } = useAccount("public");
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [error, setError] = useState<{ notFound: boolean; message: string } | null>(null);
  // Inscrições ativas da pessoa logada neste evento (para não oferecer a compra de novo).
  // Evento comum: só uma; programa: pode ter um avulso por encontro.
  const [mineAll, setMineAll] = useState<Registration[]>([]);
  const mine = mineAll[0] ?? null;
  // Programa visto com login: traz o pacote só por convite, quando o e-mail da conta foi convidado
  const [signedView, setSignedView] = useState<PublicEvent | null>(null);
  // Forma de pagamento (só quando o evento tem preço no cartão; sem isso, Pix como sempre)
  const [method, setMethod] = useState<PaymentMethod>("pix");

  const load = useCallback(
    () =>
      eventsApi
        .get(id)
        .then((e) => {
          setError(null);
          setEvent(e);
        })
        .catch((err) => setError({ notFound: errorCode(err) === "EVENT_NOT_FOUND", message: errorText(err) })),
    [id]
  );
  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (status !== "ready") return;
    eventsApi
      .myRegistrations()
      .then((list) => setMineAll(list.filter((r) => r.eventId === id && (r.status === "pending" || r.status === "confirmed"))))
      .catch(() => setMineAll([])); // sem isso a página segue funcionando; a compra avisa se já tiver vaga
  }, [status, id]);
  // Depois de sair da conta, a inscrição da sessão anterior não vale mais
  const current = status === "ready" ? mine : null;

  const program = !!event && isProgramEvent(event);
  useEffect(() => {
    if (status !== "ready" || !program) return;
    eventsApi
      .getSignedIn(id)
      .then(setSignedView)
      .catch(() => setSignedView(null)); // fica a versão pública (sem o pacote por convite)
  }, [status, program, id]);

  // Barra fixa de compra (celular): some enquanto o botão do quadro de inscrição está na tela, para não repetir
  const boxRef = useRef<HTMLDivElement>(null);
  const [boxVisible, setBoxVisible] = useState(false);
  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setBoxVisible(entry.isIntersecting), { threshold: 0.6 });
    io.observe(box);
    return () => io.disconnect();
  }, [event]);

  if (error) {
    return (
      <div className="rp-card rp-empty">
        <Avatar size={90} state="thinking" dot={false} />
        <h2>{error.notFound ? "Evento não encontrado" : "Não foi possível carregar o evento"}</h2>
        <p className="rp-muted">{error.message}</p>
        <div className="rp-row" style={{ justifyContent: "center" }}>
          {!error.notFound && (
            <button type="button" className="rp-btn secondary" onClick={load}>
              Tentar de novo
            </button>
          )}
          <Link className="rp-btn" href={EVENTS}>
            Ver eventos
          </Link>
        </div>
      </div>
    );
  }
  if (!event) return <Loading />;

  if (program) {
    const signedIn = status === "ready";
    return <ProgramDetail event={(signedIn && signedView) || event} regs={signedIn ? mineAll : []} signedIn={signedIn} />;
  }

  const card = hasCard(event);
  const useCard = card && method === "card";
  const pay = paymentPath(event.id, { paymentMethod: useCard ? "card" : null });
  const buyLabel = isFree(event) ? "Garantir minha vaga" : useCard ? "Pagar com cartão" : "Comprar com Pix";
  const buyable = !current && canBuy(event);
  // Sem login, a página de pagamento manda para entrar e volta para ela depois
  const buyButton = (
    <Link className="rp-btn block coral ev-buy" href={pay}>
      {isFree(event) ? <Icon name="check" size={20} /> : <Icon name="money" size={20} />} {buyLabel}
    </Link>
  );
  // Pagamento pendente: volta para a mesma forma (o Pix ou o checkout do cartão)
  const pendingCard = current?.status === "pending" && current.paymentMethod === "card";

  let action: React.ReactNode;
  if (current?.status === "confirmed") {
    action = (
      <div className="rp-stack" style={{ gap: 12 }}>
        <p className="ev-ok-line" role="status">
          <Icon name="check" size={20} /> Sua vaga está garantida!
        </p>
        <Link className="rp-btn block secondary" href={MY_EVENTS}>
          Ver em Meus eventos
        </Link>
      </div>
    );
  } else if (current?.status === "pending") {
    action = (
      <div className="rp-stack" style={{ gap: 12 }}>
        <p className="ev-wait-line" role="status">
          {pendingCard ? "Seu pagamento com cartão ainda não foi concluído." : "Seu Pix está aguardando pagamento."}
        </p>
        <Link className="rp-btn block coral" href={paymentPath(event.id, { paymentMethod: pendingCard ? "card" : null })}>
          Continuar pagamento
        </Link>
      </div>
    );
  } else if (buyable) {
    action = card ? (
      <div className="rp-stack" style={{ gap: 12 }}>
        <PayMethodPicker item={event} value={method} onChange={setMethod} />
        {buyButton}
      </div>
    ) : (
      buyButton
    );
  } else {
    action = (
      <p className="ev-closed-line" role="status">
        {isSoldOut(event) ? "Esgotado: as vagas deste evento acabaram." : "As inscrições para este evento estão encerradas."}
      </p>
    );
  }

  return (
    <article className={`ev-detail${buyable ? " has-bar" : ""}`}>
      <Link href={EVENTS} className="rp-back">
        <Icon name="arrowLeft" size={18} /> Todos os eventos
      </Link>
      <EventArt url={event.bannerUrl} startsAt={event.startsAt} format={event.format} size="big" />

      <div className="ev-detail-grid">
        <div className="ev-detail-main">
          <Eyebrow startsAt={event.startsAt} bannerUrl={event.bannerUrl} />
          <h1>{event.title}</h1>
          <Mentor name={event.mentorName} className="ev-mentor big" />
          <EventFacts startsAt={event.startsAt} format={event.format} location={event.location} />
          <section className="ev-about">
            <h2>Sobre o evento</h2>
            <p className="rp-pre">{event.description}</p>
          </section>
        </div>

        <aside className="rp-card ev-buybox" aria-label="Inscrição">
          <div className="ev-card-foot">
            <Price event={event} />
            <Seats event={event} />
          </div>
          {card && <BothPrices item={event} />}
          <div ref={boxRef}>{action}</div>
          {!isFree(event) && !current && !useCard && (
            <p className="ev-hint">
              <Icon name="phone" size={16} /> Pagamento por Pix, no app do seu banco. A vaga é confirmada assim que o Pix é pago.
            </p>
          )}
          {!current && useCard && (
            <p className="ev-hint">
              <Icon name="lock" size={16} /> Você paga no Mercado Pago, em ambiente seguro, e volta para cá. A vaga é confirmada assim que o
              cartão é aprovado.
            </p>
          )}
          <ProSeal event={event} />
          <div className="ev-policy">
            <h2>Política de cancelamento</h2>
            <p>{CANCEL_POLICY}</p>
          </div>
        </aside>
      </div>

      {buyable && (
        <div className={`ev-bar${boxVisible ? " hide" : ""}`} role="region" aria-label="Comprar" inert={boxVisible}>
          <div>
            <Price event={event} />
            <small>{event.paidSeatsAvailable === 1 ? "Resta 1 vaga" : `Restam ${event.paidSeatsAvailable} vagas`}</small>
          </div>
          {buyButton}
        </div>
      )}
    </article>
  );
}
