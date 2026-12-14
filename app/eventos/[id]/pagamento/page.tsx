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
  daysLabel,
  daysUntil,
  calendarItems,
  formatEventDate,
  purchaseErrorText,
  type PublicEvent,
  type Registration,
} from "@/lib/eventos/api";
import { formatCents } from "@/lib/recrutadora/api";
import Icon from "../../../recrutadora/icons";
import { Loading } from "../../../recrutadora/ui";
import { choiceFromUrl, EVENTS, MY_EVENTS, useAccount, VERIFY, withNext } from "../../AccountProvider";
import { AddToCalendar } from "../../parts";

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
  // Programa: tipo de inscrição e encontro escolhidos na página do evento (?oferta=&encontro=)
  const [choice] = useState(choiceFromUrl);

  /** Gera o Pix (ou recupera o que ainda vale: chamar de novo é seguro). */
  const purchase = useCallback(async () => {
    setBusy(true);
    setFailure(null);
    try {
      setReg(await eventsApi.purchase(id, choice));
      setNow(Date.now());
    } catch (err) {
      if (errorCode(err) === "EMAIL_NOT_VERIFIED") {
        router.replace(withNext(VERIFY, pathname + window.location.search));
        return;
      }
      setReg(null);
      setFailure({ code: errorCode(err), title: errorTitle(err), message: purchaseErrorText(err) });
    } finally {
      setBusy(false);
    }
  }, [id, choice, pathname, router]);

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
  // Programa: o preço e a data são os da opção escolhida (avulso: o encontro; pacote: o 1º encontro)
  const offer = choice.offerId ? event?.offers?.find((o) => o.id === choice.offerId) : undefined;
  const chosenSession = choice.sessionId ? event?.sessions?.find((s) => s.id === choice.sessionId) : undefined;
  const isProgram = !!choice.offerId || !!reg?.offer;
  const startsAt = reg?.session?.startsAt ?? reg?.event?.sessions?.[0]?.startsAt ?? chosenSession?.startsAt ?? reg?.event?.startsAt ?? event?.startsAt;
  const offerName = reg?.offer?.name ?? offer?.name;
  const sessionPos = reg?.session?.position ?? chosenSession?.position;
  const detail = offerName ? `${offerName}${sessionPos ? ` · encontro ${sessionPos}` : ""}` : null;
  const amount =
    reg?.amountCents != null ? formatCents(reg.amountCents) : isProgram ? offer?.priceFormatted : event?.priceFormatted;
  const free = reg?.amountCents != null ? reg.amountCents === 0 : isProgram ? offer?.priceCents === 0 : event?.priceCents === 0;
  const back = `/eventos/${encodeURIComponent(id)}`;

  // Resumo compacto: título, data (Brasília) e valor
  const summary = (
    <div className="ev-pay-summary">
      <div>
        <strong>{title}</strong>
        {detail && <span>{detail}</span>}
        {startsAt && (
          <span>
            {isProgram && !sessionPos ? "1º encontro: " : ""}
            {formatEventDate(startsAt)} (Brasília)
          </span>
        )}
      </div>
      {amount && !free && <b className="ev-price">{amount}</b>}
    </div>
  );

  if (failure) {
    // Programa: sem vaga, venda encerrada ou opção indisponível voltam para escolher outra opção
    const chooseAgain =
      isProgram && ["EVENT_SOLD_OUT", "EVENT_SALES_CLOSED", "OFFER_NOT_FOUND", "OFFER_REQUIRED", "SESSION_REQUIRED", "SESSION_NOT_FOUND"].includes(failure.code);
    const goEvents = !chooseAgain && ["EVENT_SOLD_OUT", "EVENT_SALES_CLOSED", "EVENT_NOT_FOUND"].includes(failure.code);
    return (
      <div className="ev-pay rp-card" role="alert">
        <div className="ev-pay-head">
          <Avatar size={72} state="thinking" dot={false} />
          <h1>{failure.title}</h1>
          <p className="rp-muted">{failure.message}</p>
        </div>
        {summary}
        <div className="ev-pay-actions">
          {failure.code === "ALREADY_REGISTERED" ? (
            <Link className="rp-btn block" href={MY_EVENTS}>
              Ver em Meus eventos
            </Link>
          ) : chooseAgain ? (
            <Link className="rp-btn block" href={back}>
              Escolher outra opção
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
          <Link className="ev-textlink" href={back}>
            Voltar para o evento
          </Link>
        </div>
      </div>
    );
  }

  if (!reg) return <Loading />;

  if (reg.status === "confirmed") {
    const days = startsAt ? daysUntil(startsAt) : null;
    return (
      <div className="ev-pay rp-card ev-pay-done" role="status">
        <div className="ev-pay-head">
          <span className="ev-done-icon" aria-hidden="true">
            <Icon name="check" size={34} />
          </span>
          <h1>Sua vaga está garantida!</h1>
          <p className="rp-muted">{free ? "Inscrição confirmada." : "Pagamento confirmado."} Você recebeu um e-mail com a confirmação.</p>
          {days !== null && days >= 0 && <span className="ev-days">{daysLabel(days)}</span>}
        </div>
        {summary}
        {reg.requiresClearance && !reg.clearedAt && (
          <p className="ev-hint center">
            <Icon name="lock" size={16} /> Agora a mentora vai liberar a sua inscrição. Preencha a ficha de entrada que enviamos por e-mail.
          </p>
        )}
        <p className="ev-hint center">
          <Icon name="mail" size={16} />{" "}
          {reg.event?.isProgram
            ? "O link de cada encontro é enviado por e-mail no dia e fica disponível em Meus eventos."
            : "O link de acesso é enviado por e-mail no dia do evento e fica disponível em Meus eventos."}
        </p>
        <div className="ev-pay-actions">
          {reg.event && <AddToCalendar event={calendarItems(reg.event)} />}
          <Link className="rp-btn block" href={MY_EVENTS}>
            Ver em Meus eventos
          </Link>
        </div>
      </div>
    );
  }

  if (reg.status === "expired" || reg.status === "cancelled") {
    const expired = reg.status === "expired";
    return (
      <div className="ev-pay rp-card" role="status">
        <div className="ev-pay-head">
          <Avatar size={72} state="thinking" dot={false} />
          <h1>{expired ? "O Pix expirou" : "Inscrição cancelada"}</h1>
          <p className="rp-muted">
            {expired
              ? "O prazo de 30 minutos para pagar terminou e nada foi cobrado. Gere outro Pix para garantir sua vaga."
              : "Esta inscrição foi cancelada. Se quiser, gere um novo Pix para se inscrever de novo."}
          </p>
        </div>
        {summary}
        <div className="ev-pay-actions">
          <button type="button" className="rp-btn block coral" onClick={purchase} disabled={busy}>
            {busy ? "Gerando…" : "Gerar outro Pix"}
          </button>
          <Link className="ev-textlink" href={back}>
            Voltar para o evento
          </Link>
        </div>
      </div>
    );
  }

  // Pendente: tempo, QR code, copia e cola, como pagar e consulta automática
  const pix = reg.pix;
  return (
    <div className="ev-pay rp-card">
      <Link href={back} className="rp-back">
        <Icon name="arrowLeft" size={18} /> Voltar para o evento
      </Link>
      <div className="ev-pay-head">
        <h1>Pague com Pix</h1>
        <p className="rp-muted">O pagamento é feito no app do seu banco.</p>
      </div>
      {summary}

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

      {pix?.qrCodeBase64 && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="ev-qr" src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR Code do Pix para pagar a inscrição" />
      )}

      {pix?.qrCode ? (
        <div className="ev-copy">
          <CopyButton text={pix.qrCode} label="Copiar código Pix" className="rp-btn block coral" icon={<Icon name="copy" size={18} />} />
          <details className="ev-code-box">
            <summary>Ver o código</summary>
            <label className="rp-sr" htmlFor="ev-pix-code">
              Código Pix copia e cola
            </label>
            <textarea id="ev-pix-code" className="rp-input ev-code" readOnly rows={4} value={pix.qrCode} onFocus={(e) => e.currentTarget.select()} />
          </details>
        </div>
      ) : (
        <p className="rp-alert">Não recebemos o código deste Pix. Gere outro para continuar.</p>
      )}

      <p className="ev-waiting" role="status">
        <span className="ev-dot" aria-hidden="true" /> Aguardando o pagamento
      </p>
      {pollTrouble && <p className="rp-muted ev-small center">Sem conexão no momento. Continuamos tentando.</p>}

      <section className="ev-howto" aria-labelledby="ev-howto-title">
        <h2 id="ev-howto-title">Como pagar</h2>
        <ol>
          <li>
            <span className="n">1</span>
            <span>Abra o <strong>app do seu banco</strong> e escolha <strong>Pix</strong>.</span>
          </li>
          <li>
            <span className="n">2</span>
            <span>
              <strong>Leia o QR Code</strong> com a câmera ou escolha <strong>Pix Copia e Cola</strong> e cole o código.
            </span>
          </li>
          <li>
            <span className="n">3</span>
            <span>Confirme no app do banco. A confirmação aparece aqui sozinha, sem atualizar a página.</span>
          </li>
        </ol>
      </section>

      {!pix?.qrCode && (
        <button type="button" className="rp-btn block coral" onClick={purchase} disabled={busy}>
          {busy ? "Gerando…" : "Gerar outro Pix"}
        </button>
      )}
      <p className="rp-muted ev-small center">
        Pagamento processado pelo Mercado Pago. Se você já pagou e fechou esta página, a confirmação chega por e-mail e aparece em{" "}
        <Link href={MY_EVENTS}>Meus eventos</Link>.
      </p>
    </div>
  );
}
