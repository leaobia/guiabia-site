"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import {
  errorText,
  errorTitle,
  eventsApi,
  formatShortDate,
  REFUND_LABEL,
  STATUS_LABEL,
  type Registration,
} from "@/lib/eventos/api";
import { formatCents } from "@/lib/recrutadora/api";
import { useConfirm } from "../../recrutadora/ConfirmDialog";
import Icon from "../../recrutadora/icons";
import { ErrorMessage, Loading, Success } from "../../recrutadora/ui";
import { EVENTS, paymentPath, useAccount } from "../AccountProvider";
import { Banner, EventFacts } from "../parts";

const upcoming = (r: Registration) => !!r.event && Date.parse(r.event.startsAt) > Date.now();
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
            title: "Cancelar e pedir reembolso?",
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

  return (
    <div className="rp-stack lg">
      {dialog}
      <header className="rp-stack" style={{ gap: 8 }}>
        <h1>Meus eventos</h1>
        <p className="rp-muted">Suas inscrições, o link de acesso e o reembolso, quando houver.</p>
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
        <div className="ev-list">
          {list.map((r) => (
            <RegistrationCard key={r.id} r={r} now={now} busy={cancelling === r.id} onCancel={() => cancel(r)} />
          ))}
        </div>
      )}
    </div>
  );
}

function RegistrationCard({ r, now, busy, onCancel }: { r: Registration; now: number; busy: boolean; onCancel: () => void }) {
  const e = r.event;
  const paid = r.kind === "paid" && (r.amountCents ?? 0) > 0;
  const started = !!e && Date.parse(e.startsAt) <= now;
  const tone = r.status === "confirmed" ? "active" : r.status === "pending" ? "submitted" : "closed";

  return (
    <article className="rp-card ev-reg">
      {e && <Banner url={e.bannerUrl} title={e.title} />}
      <div className="rp-stack ev-reg-body">
        <div className="rp-row">
          <span className={`rp-badge ${tone}`}>{STATUS_LABEL[r.status] ?? r.status}</span>
          {r.kind === "pro" && <span className="rp-badge">Vaga BIA Pro</span>}
          {paid && r.status !== "pending" && <span className="rp-muted">{formatCents(r.amountCents ?? 0)}</span>}
        </div>
        <h2>
          {e ? <Link href={`/eventos/${encodeURIComponent(e.id)}`}>{e.title}</Link> : "Evento"}
        </h2>
        {e && <EventFacts startsAt={e.startsAt} format={e.format} location={e.location} />}
        {e?.status === "cancelled" && <p className="rp-alert">Este evento foi cancelado pela organização.</p>}

        {r.status === "confirmed" && r.meetingUrl ? (
          <a className="rp-btn block" href={r.meetingUrl} target="_blank" rel="noopener noreferrer">
            <Icon name="link" size={18} /> Entrar no evento
          </a>
        ) : (
          r.status === "confirmed" &&
          e?.format === "online" &&
          !started && (
            <p className="rp-muted ev-small">
              <Icon name="mail" size={16} /> O link de acesso aparece aqui e chega por e-mail no dia do evento.
            </p>
          )
        )}

        {r.refundStatus && <p className={r.refundStatus === "failed" ? "rp-alert" : "rp-ok"}>{REFUND_LABEL[r.refundStatus]}</p>}

        {r.status === "pending" && (
          <Link className="rp-btn block coral" href={paymentPath(r.eventId)}>
            Continuar pagamento
          </Link>
        )}

        {r.canCancel && (
          <div className="rp-stack" style={{ gap: 6 }}>
            <button type="button" className="rp-btn block danger" onClick={onCancel} disabled={busy}>
              {busy ? "Cancelando…" : r.status === "confirmed" && paid ? "Cancelar e pedir reembolso" : r.status === "pending" ? "Cancelar inscrição" : "Liberar minha vaga"}
            </button>
            {r.status === "confirmed" && paid && r.refundDeadline && (
              <p className="rp-muted ev-small">Reembolso integral se cancelar até {formatShortDate(r.refundDeadline)} (horário de Brasília).</p>
            )}
          </div>
        )}
        {!r.canCancel && r.status === "confirmed" && paid && !started && r.refundDeadline && (
          <p className="rp-muted ev-small">O prazo para cancelar com reembolso terminou em {formatShortDate(r.refundDeadline)}.</p>
        )}
      </div>
    </article>
  );
}
