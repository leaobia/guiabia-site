"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import {
  CANCEL_POLICY,
  canBuy,
  errorCode,
  errorText,
  eventsApi,
  isFree,
  isSoldOut,
  type PublicEvent,
  type Registration,
} from "@/lib/eventos/api";
import Icon from "../../recrutadora/icons";
import { Loading } from "../../recrutadora/ui";
import { EVENTS, MY_EVENTS, paymentPath, useAccount } from "../AccountProvider";
import { Banner, EventFacts, Price, ProSeal, Seats } from "../parts";

export default function EventDetail({ id }: { id: string }) {
  const { status } = useAccount("public");
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [error, setError] = useState<{ notFound: boolean; message: string } | null>(null);
  // Inscrição ativa da pessoa logada neste evento (para não oferecer a compra de novo)
  const [mine, setMine] = useState<Registration | null>(null);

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
      .then((list) => setMine(list.find((r) => r.eventId === id && (r.status === "pending" || r.status === "confirmed")) ?? null))
      .catch(() => setMine(null)); // sem isso a página segue funcionando; a compra avisa se já tiver vaga
  }, [status, id]);
  // Depois de sair da conta, a inscrição da sessão anterior não vale mais
  const current = status === "ready" ? mine : null;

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

  const pay = paymentPath(event.id);
  const buyLabel = isFree(event) ? "Garantir minha vaga" : "Comprar com Pix";

  let action: React.ReactNode;
  if (current?.status === "confirmed") {
    action = (
      <div className="rp-stack">
        <p className="rp-ok" role="status">Você já tem vaga garantida neste evento.</p>
        <Link className="rp-btn block secondary" href={MY_EVENTS}>
          Ver em Meus eventos
        </Link>
      </div>
    );
  } else if (current?.status === "pending") {
    action = (
      <div className="rp-stack">
        <p className="rp-notice" role="status">Você tem um Pix aguardando pagamento para este evento.</p>
        <Link className="rp-btn block" href={pay}>
          Continuar pagamento
        </Link>
      </div>
    );
  } else if (canBuy(event)) {
    action = (
      // Sem login, a página de pagamento manda para entrar e volta para ela depois
      <Link className="rp-btn block coral ev-buy" href={pay}>
        {isFree(event) ? <Icon name="check" size={20} /> : <Icon name="money" size={20} />} {buyLabel}
      </Link>
    );
  } else {
    action = (
      <p className="rp-alert" role="status">
        {isSoldOut(event) ? "Esgotado: as vagas deste evento acabaram." : "As inscrições para este evento estão encerradas."}
      </p>
    );
  }

  return (
    <article className="ev-detail">
      <Link href={EVENTS} className="rp-back">
        <Icon name="arrowLeft" size={18} /> Todos os eventos
      </Link>
      <Banner url={event.bannerUrl} title={event.title} big />

      <div className="ev-detail-grid">
        <div className="rp-stack">
          <h1>{event.title}</h1>
          <EventFacts startsAt={event.startsAt} format={event.format} location={event.location} />
          <p className="rp-pre ev-description">{event.description}</p>
        </div>

        <aside className="rp-card rp-stack ev-buybox" aria-label="Inscrição">
          <div className="rp-between">
            <Price event={event} />
            <Seats event={event} />
          </div>
          {action}
          {!isFree(event) && <p className="rp-muted ev-small">Pagamento por Pix, no app do seu banco. A vaga é confirmada assim que o Pix é pago.</p>}
          <ProSeal event={event} />
          <div className="ev-policy">
            <h2>Política de cancelamento</h2>
            <p>{CANCEL_POLICY}</p>
          </div>
        </aside>
      </div>
    </article>
  );
}
