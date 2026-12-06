"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import CopyButton from "@/components/CopyButton";
import {
  errorCode,
  errorText,
  errorTitle,
  eventsApi,
  formatEventDate,
  type PublicEvent,
  type Registration,
} from "@/lib/eventos/api";
import { formatCents } from "@/lib/recrutadora/api";
import Icon from "../../../recrutadora/icons";
import { Loading } from "../../../recrutadora/ui";
import { EVENTS, MY_EVENTS, useAccount, VERIFY, withNext } from "../../AccountProvider";

const POLL_MS = 5000;

type Failure = { code: string; title: string; message: string };

/** "29:41" até o Pix vencer. */
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export default function Pagamento() {
  const { id } = useParams<{ id: string }>();
  const { ready } = useAccount("user");
  const router = useRouter();
  const pathname = usePathname();

  const [reg, setReg] = useState<Registration | null>(null);
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);
  const [pollTrouble, setPollTrouble] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const started = useRef(false);

  /** Gera o Pix (ou recupera o que ainda vale: chamar de novo é seguro). */
  const purchase = useCallback(async () => {
    setBusy(true);
    setFailure(null);
    try {
      setReg(await eventsApi.purchase(id));
      setNow(Date.now());
    } catch (err) {
      if (errorCode(err) === "EMAIL_NOT_VERIFIED") {
        router.replace(withNext(VERIFY, pathname));
        return;
      }
      setReg(null);
      setFailure({ code: errorCode(err), title: errorTitle(err), message: errorText(err) });
    } finally {
      setBusy(false);
    }
  }, [id, pathname, router]);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true; // evita duas compras ao mesmo tempo (modo de desenvolvimento roda o efeito duas vezes)
    void purchase();
    eventsApi.get(id).then(setEvent).catch(() => {}); // só para mostrar o preço e o título; a compra já trata os erros
  }, [ready, id, purchase]);

  // Consulta o pagamento a cada 5 s enquanto está pendente. Para ao sair da página ou quando confirmar/expirar.
  const regId = reg?.id;
  const pending = reg?.status === "pending";
  const checking = useRef(false);
  const check = useCallback(async () => {
    if (!regId || checking.current) return;
    checking.current = true;
    try {
      setReg(await eventsApi.registration(regId));
      setPollTrouble(false);
    } catch {
      setPollTrouble(true); // sem internet por um momento: continua tentando
    } finally {
      checking.current = false;
    }
  }, [regId]);

  const expiresAt = reg?.pix?.expiresAt ? Date.parse(reg.pix.expiresAt) : NaN;
  useEffect(() => {
    if (!pending) return;
    const poll = setInterval(check, POLL_MS);
    let checkedAtEnd = false;
    const clock = setInterval(() => {
      const t = Date.now();
      setNow(t);
      // Quando o tempo acaba, confere na hora (o back marca como expirado)
      if (!checkedAtEnd && t >= expiresAt) {
        checkedAtEnd = true;
        void check();
      }
    }, 1000);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [pending, check, expiresAt]);

  const remaining = expiresAt - now;
  const timeUp = pending && Number.isFinite(remaining) && remaining <= 0;

  if (!ready || (busy && !reg && !failure)) return <Loading />;

  const title = reg?.event?.title ?? event?.title ?? "Evento";
  const startsAt = reg?.event?.startsAt ?? event?.startsAt;
  const amount = reg?.amountCents != null ? formatCents(reg.amountCents) : event?.priceFormatted;
  const free = reg?.amountCents === 0 || event?.priceCents === 0;
  const back = `/eventos/${encodeURIComponent(id)}`;

  const summary = (
    <div className="ev-pay-summary">
      <strong>{title}</strong>
      {startsAt && <span>{formatEventDate(startsAt)} (horário de Brasília)</span>}
      {amount && !free && <span className="ev-price">{amount}</span>}
    </div>
  );

  if (failure) {
    const goEvents = ["EVENT_SOLD_OUT", "EVENT_SALES_CLOSED", "EVENT_NOT_FOUND"].includes(failure.code);
    return (
      <div className="ev-pay rp-card rp-stack" role="alert">
        <Avatar size={80} state="thinking" dot={false} />
        <h1>{failure.title}</h1>
        <p className="rp-muted">{failure.message}</p>
        {summary}
        <div className="rp-stack">
          {failure.code === "ALREADY_REGISTERED" ? (
            <Link className="rp-btn block" href={MY_EVENTS}>
              Ver em Meus eventos
            </Link>
          ) : goEvents ? (
            <Link className="rp-btn block" href={EVENTS}>
              Ver outros eventos
            </Link>
          ) : (
            <button type="button" className="rp-btn block" onClick={purchase} disabled={busy}>
              {busy ? "Tentando…" : "Tentar de novo"}
            </button>
          )}
          <Link className="rp-btn block secondary" href={back}>
            Voltar para o evento
          </Link>
        </div>
      </div>
    );
  }

  if (!reg) return <Loading />;

  if (reg.status === "confirmed") {
    return (
      <div className="ev-pay rp-card rp-stack" role="status">
        <Avatar size={90} state="greeting" dot={false} />
        <h1>{free ? "Inscrição confirmada!" : "Pagamento confirmado!"}</h1>
        <p className="rp-ok">Você recebeu um e-mail com a confirmação.</p>
        {summary}
        <p className="rp-muted">O link de acesso é enviado por e-mail no dia do evento e fica disponível em Meus eventos.</p>
        <Link className="rp-btn block" href={MY_EVENTS}>
          Ver em Meus eventos
        </Link>
      </div>
    );
  }

  if (reg.status === "expired" || reg.status === "cancelled") {
    const expired = reg.status === "expired";
    return (
      <div className="ev-pay rp-card rp-stack" role="status">
        <Avatar size={80} state="thinking" dot={false} />
        <h1>{expired ? "O Pix expirou" : "Inscrição cancelada"}</h1>
        <p className="rp-muted">
          {expired
            ? "O prazo de 30 minutos para pagar terminou e nada foi cobrado. Gere outro Pix para garantir sua vaga."
            : "Esta inscrição foi cancelada. Se quiser, gere um novo Pix para se inscrever de novo."}
        </p>
        {summary}
        <button type="button" className="rp-btn block coral" onClick={purchase} disabled={busy}>
          {busy ? "Gerando…" : "Gerar outro Pix"}
        </button>
        <Link className="rp-btn block secondary" href={back}>
          Voltar para o evento
        </Link>
      </div>
    );
  }

  // Pendente: QR code, copia e cola, contagem e consulta automática
  const pix = reg.pix;
  return (
    <div className="ev-pay rp-card rp-stack">
      <Link href={back} className="rp-back">
        <Icon name="arrowLeft" size={18} /> Voltar para o evento
      </Link>
      <h1>Pague com Pix</h1>
      {summary}

      <ol className="ev-steps">
        <li>Abra o <strong>app do seu banco</strong> e escolha pagar com Pix.</li>
        <li>
          <strong>Leia o QR Code</strong> com a câmera ou use <strong>Pix Copia e Cola</strong> com o código abaixo.
        </li>
        <li>Confirme o pagamento no app do banco. A confirmação aparece aqui sozinha.</li>
      </ol>

      {pix?.qrCodeBase64 && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="ev-qr" src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR Code do Pix para pagar a inscrição" />
      )}

      {pix?.qrCode ? (
        <div className="rp-stack" style={{ gap: 8 }}>
          <CopyButton text={pix.qrCode} label="Copiar código Pix" className="rp-btn block" icon={<Icon name="copy" size={18} />} />
          <label className="rp-sr" htmlFor="ev-pix-code">
            Código Pix copia e cola
          </label>
          <textarea id="ev-pix-code" className="rp-input ev-code" readOnly rows={3} value={pix.qrCode} onFocus={(e) => e.currentTarget.select()} />
        </div>
      ) : (
        <p className="rp-alert">Não recebemos o código deste Pix. Gere outro para continuar.</p>
      )}

      <div className={`ev-timer${timeUp ? " over" : ""}`} role="timer" aria-live="off">
        <Icon name="clock" size={20} />
        {Number.isFinite(remaining) ? (
          timeUp ? (
            <span>Tempo esgotado. Conferindo o pagamento…</span>
          ) : (
            <span>
              Pague em até <strong>{mmss(remaining)}</strong>
            </span>
          )
        ) : (
          <span>O Pix vale por 30 minutos.</span>
        )}
      </div>

      <p className="ev-waiting" role="status">
        <span className="ev-dot" aria-hidden="true" /> Aguardando o pagamento. Não precisa atualizar a página.
      </p>
      {pollTrouble && <p className="rp-muted ev-small">Sem conexão no momento. Continuamos tentando.</p>}

      {!pix?.qrCode && (
        <button type="button" className="rp-btn block coral" onClick={purchase} disabled={busy}>
          {busy ? "Gerando…" : "Gerar outro Pix"}
        </button>
      )}
      <p className="rp-muted ev-small">
        Pagamento processado pelo Mercado Pago. Se você já pagou e fechou esta página, a confirmação chega por e-mail e aparece em{" "}
        <Link href={MY_EVENTS}>Meus eventos</Link>.
      </p>
    </div>
  );
}
