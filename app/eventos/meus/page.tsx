"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import {
  errorText,
  errorTitle,
  eventsApi,
  formatShortDate,
  daysLabel,
  daysUntil,
  REFUND_LABEL,
  STATUS_LABEL,
  type Registration,
} from "@/lib/eventos/api";
import { formatCents } from "@/lib/recrutadora/api";
import { useConfirm } from "../../recrutadora/ConfirmDialog";
import Icon from "../../recrutadora/icons";
import { ErrorMessage, Loading, Success } from "../../recrutadora/ui";
import { EVENTS, paymentPath, useAccount } from "../AccountProvider";
import { AddToCalendar, EventArt, EventFacts, Eyebrow, Mentor } from "../parts";

const upcoming = (r: Registration, now = Date.now()) => !!r.event && Date.parse(r.event.startsAt) > now;
// Ativas e futuras primeiro (pela data do evento); depois o histórico, do mais recente para o mais antigo
const order = (a: Registration, b: Registration) => {
  const ua = upcoming(a) && (a.status === "confirmed" || a.status === "pending");
  const ub = upcoming(b) && (b.status === "confirmed" || b.status === "pending");
  if (ua !== ub) return ua ? -1 : 1;
  const da = Date.parse(a.event?.startsAt ?? a.createdAt);
  const db = Date.parse(b.event?.startsAt ?? b.createdAt);
  return ua ? da - db : db - da;
};

export default function MeusEventos() {
  const { ready } = useAccount("user");
  const [list, setList] = useState<Registration[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; title: string; text: string } | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [dialog, confirm] = useConfirm();
  // Hora de referência para "o evento já começou?" (atualizada a cada carregamento da lista)
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(
    () =>
      eventsApi
        .myRegistrations()
        .then((regs) => {
          setList(regs.sort(order));
          setNow(Date.now());
          setError(null);
        })
        .catch((err) => setError(errorText(err))),
    []
  );

  useEffect(() => {
    if (ready) void load();
  }, [ready, load]);

  if (!ready) return <Loading />;

  const cancel = async (r: Registration) => {
    const paid = r.status === "confirmed" && r.kind === "paid" && (r.amountCents ?? 0) > 0;
    const title = r.event?.title ?? "este evento";
    const ok = await confirm(
      paid
        ? {
            title: "Cancelar sua inscrição?",
            message: (
              <>
                Sua vaga em <strong>{title}</strong> será liberada e o valor de{" "}
                <strong>{formatCents(r.amountCents ?? 0)}</strong> volta pelo Pix para a conta usada no pagamento.
                {r.refundDeadline && (
                  <>
                    {" "}
                    O prazo para cancelar com reembolso vai até <strong>{formatShortDate(r.refundDeadline)}</strong> (horário de
                    Brasília).
                  </>
                )}{" "}
                Essa ação não pode ser desfeita.
              </>
            ),
            confirmLabel: "Cancelar e pedir reembolso",
            cancelLabel: "Manter minha vaga",
            danger: true,
          }
        : r.status === "pending"
          ? {
              title: "Cancelar esta inscrição?",
              message: <>O Pix de <strong>{title}</strong> deixa de valer. Se ainda não pagou, nada é cobrado.</>,
              confirmLabel: "Cancelar inscrição",
              cancelLabel: "Voltar",
              danger: true,
            }
          : {
              title: "Liberar sua vaga?",
              message: <>Sua vaga em <strong>{title}</strong> será liberada para outra pessoa.</>,
              confirmLabel: "Liberar vaga",
              cancelLabel: "Manter minha vaga",
              danger: true,
            }
    );
    if (!ok) return;

    setCancelling(r.id);
    setNotice(null);
    try {
      await eventsApi.cancel(r.id);
      setNotice({
        ok: true,
        title: paid ? "Reembolso solicitado" : "Inscrição cancelada",
        text: paid ? "Sua vaga foi cancelada e o reembolso foi pedido. O valor volta pelo Pix em alguns dias." : "Pronto, sua inscrição foi cancelada.",
      });
    } catch (err) {
      setNotice({ ok: false, title: errorTitle(err), text: errorText(err) });
    } finally {
      setCancelling(null);
      await load(); // atualiza status, prazo e botões (inclusive se o prazo acabou)
    }
  };

  const active = (list ?? []).filter((r) => (r.status === "confirmed" || r.status === "pending") && upcoming(r, now));
  const past = (list ?? []).filter((r) => !active.includes(r));

  return (
    <div className="ev-page">
      {dialog}
      <header className="ev-hero">
        <h1>Meus eventos</h1>
        <p>Suas inscrições, o link de acesso e o reembolso, quando houver.</p>
      </header>

      {notice &&
        (notice.ok ? (
          <Success>
            <strong>{notice.title}.</strong> {notice.text}
          </Success>
        ) : (
          <p className="rp-alert" role="alert">
            <strong>{notice.title}.</strong> {notice.text}
          </p>
        ))}

      {error ? (
        <div className="rp-stack">
          <ErrorMessage error={error} />
          <div>
            <button type="button" className="rp-btn secondary" onClick={load}>
              Tentar de novo
            </button>
          </div>
        </div>
      ) : !list ? (
        <Loading />
      ) : list.length === 0 ? (
        <div className="rp-card rp-empty">
          <Avatar size={90} state="greeting" dot={false} />
          <h2>Você ainda não tem inscrições</h2>
          <p className="rp-muted">Quando garantir sua vaga em um evento, ela aparece aqui com o link de acesso.</p>
          <Link className="rp-btn" href={EVENTS}>
            Ver eventos
          </Link>
        </div>
      ) : (
        <>
          {active.length > 0 ? (
            <section className="ev-section" aria-labelledby="ev-next">
              <h2 id="ev-next">Próximos</h2>
              <div className="ev-list">
                {active.map((r) => (
                  <RegistrationCard key={r.id} r={r} now={now} busy={cancelling === r.id} onCancel={() => cancel(r)} />
                ))}
              </div>
            </section>
          ) : (
            <div className="rp-card rp-empty">
              <h2>Nenhum evento marcado</h2>
              <Link className="rp-btn" href={EVENTS}>
                Ver eventos
              </Link>
            </div>
          )}
          {past.length > 0 && (
            <section className="ev-section" aria-labelledby="ev-past">
              <h2 id="ev-past">Anteriores</h2>
              <div className="ev-list">
                {past.map((r) => (
                  <PastCard key={r.id} r={r} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

/** Inscrição ativa: confirmada (destaque positivo) ou aguardando o Pix. */
function RegistrationCard({ r, now, busy, onCancel }: { r: Registration; now: number; busy: boolean; onCancel: () => void }) {
  const e = r.event;
  const paid = r.kind === "paid" && (r.amountCents ?? 0) > 0;
  const confirmed = r.status === "confirmed";
  const days = e ? daysUntil(e.startsAt, now) : null;

  return (
    <article className={`rp-card ev-reg ${confirmed ? "is-ok" : "is-wait"}`}>
      {confirmed ? (
        <div className="ev-reg-flag ok">
          <Icon name="check" size={20} />
          <strong>Sua vaga está garantida!</strong>
          {days !== null && <span className="ev-days">{daysLabel(days)}</span>}
        </div>
      ) : (
        <div className="ev-reg-flag wait">
          <Icon name="clock" size={20} />
          <strong>Falta pagar o Pix</strong>
        </div>
      )}
      {e && <EventArt url={e.bannerUrl} startsAt={e.startsAt} format={e.format} />}
      <div className="ev-reg-body">
        {e && <Eyebrow startsAt={e.startsAt} bannerUrl={e.bannerUrl} />}
        <h3>{e ? <Link href={`/eventos/${encodeURIComponent(e.id)}`}>{e.title}</Link> : "Evento"}</h3>
        <Mentor name={e?.mentorName} />
        {e && <EventFacts startsAt={e.startsAt} format={e.format} location={e.location} />}
        {r.kind === "pro" && <span className="rp-badge">Vaga BIA Pro</span>}
        {e?.status === "cancelled" && <p className="rp-alert">Este evento foi cancelado pela organização.</p>}
        {r.refundStatus && <p className={r.refundStatus === "failed" ? "rp-alert" : "rp-ok"}>{REFUND_LABEL[r.refundStatus]}</p>}

        <div className="ev-reg-actions">
          {confirmed && r.meetingUrl && (
            <a className="rp-btn block" href={r.meetingUrl} target="_blank" rel="noopener noreferrer">
              <Icon name="link" size={18} /> Entrar no evento
            </a>
          )}
          {confirmed && !r.meetingUrl && e?.format === "online" && (
            <p className="ev-hint">
              <Icon name="mail" size={16} /> O link de acesso aparece aqui e chega por e-mail no dia do evento.
            </p>
          )}
          {confirmed && e && <AddToCalendar event={e} />}
          {!confirmed && (
            <Link className="rp-btn block coral" href={paymentPath(r.eventId)}>
              Continuar pagamento
            </Link>
          )}
        </div>

        {r.canCancel && (
          <div className="ev-reg-cancel">
            <button type="button" className="ev-textlink" onClick={onCancel} disabled={busy}>
              {busy ? "Cancelando…" : confirmed ? "Não vai poder ir? Cancelar inscrição" : "Desistiu? Cancelar inscrição"}
            </button>
            {/* Prazo sempre do refundDeadline da API, sem recalcular aqui */}
            {confirmed && paid && r.refundDeadline && (
              <small>Reembolso integral até {formatShortDate(r.refundDeadline)} (horário de Brasília).</small>
            )}
          </div>
        )}
        {!r.canCancel && confirmed && paid && r.refundDeadline && (
          <p className="ev-reg-cancel">
            <small>O prazo para cancelar com reembolso terminou em {formatShortDate(r.refundDeadline)} (horário de Brasília).</small>
          </p>
        )}
      </div>
    </article>
  );
}

/** Histórico: realizados, cancelados e Pix expirados, em formato compacto. */
function PastCard({ r }: { r: Registration }) {
  const e = r.event;
  return (
    <article className="rp-card ev-past">
      {e && <EventArt url={e.bannerUrl} startsAt={e.startsAt} format={e.format} size="thumb" />}
      <div className="ev-past-body">
        <h3>{e ? <Link href={`/eventos/${encodeURIComponent(e.id)}`}>{e.title}</Link> : "Evento"}</h3>
        <Mentor name={e?.mentorName} />
        {e && <p className="rp-muted ev-small">{formatShortDate(e.startsAt)} (horário de Brasília)</p>}
        <span className="rp-badge closed">{r.status === "confirmed" ? "Realizado" : STATUS_LABEL[r.status] ?? r.status}</span>
        {r.refundStatus && <p className={`ev-small ${r.refundStatus === "failed" ? "ev-bad" : "ev-good"}`}>{REFUND_LABEL[r.refundStatus]}</p>}
      </div>
    </article>
  );
}
