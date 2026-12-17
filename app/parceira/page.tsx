"use client";

// Área da Parceira do Clube de Benefícios Bia PRO. Usada no celular, na recepção: campo grande, um toque para
// validar e resultado em tela cheia (verde, vermelho ou neutro). Os códigos digitados não ficam guardados no navegador.

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  formatBrasilia,
  isNotPartner,
  isUnauthorized,
  NOT_PARTNER_TEXT,
  PARTNER_LOGIN,
  partnerApi,
  validateErrorText,
  type PartnerCoupon,
  type ValidationLog,
  type ValidationResult,
} from "@/lib/parceira/api";
import { readSession } from "@/lib/recrutadora/api";
import { Loading } from "../recrutadora/ui";

type Phase = "loading" | "failed" | "not_partner" | "ready";

export default function AreaDaParceira() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("loading");
  const [coupons, setCoupons] = useState<PartnerCoupon[]>([]);

  const toLogin = useCallback(() => router.replace(PARTNER_LOGIN), [router]);

  const load = useCallback(() => {
    setPhase("loading");
    partnerApi
      .me()
      .then((list) => {
        setCoupons(list);
        setPhase(list.length ? "ready" : "not_partner");
      })
      .catch((err) => {
        if (isUnauthorized(err)) toLogin();
        else setPhase("failed");
      });
  }, [toLogin]);

  useEffect(() => {
    // Sem login: entrar e depois voltar para cá
    if (!readSession()) toLogin();
    else load();
  }, [load, toLogin]);

  if (phase === "loading") return <Loading />;

  if (phase === "failed") {
    return (
      <div className="pc-page">
        <div className="rp-card pc-note" role="alert">
          <p>Não foi possível consultar agora. Tente de novo.</p>
          <button type="button" className="rp-btn block pc-big" onClick={load}>
            Tentar de novo
          </button>
        </div>
      </div>
    );
  }

  if (phase === "not_partner") {
    return (
      <div className="pc-page">
        <p className="rp-card pc-note" role="status">
          {NOT_PARTNER_TEXT}
        </p>
      </div>
    );
  }

  return <Validator coupons={coupons} onNotPartner={() => setPhase("not_partner")} onUnauthorized={toLogin} />;
}

function Validator({
  coupons,
  onNotPartner,
  onUnauthorized,
}: {
  coupons: PartnerCoupon[];
  onNotPartner: () => void;
  onUnauthorized: () => void;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ValidationResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [history, setHistory] = useState<ValidationLog[] | null>(null);
  const [historyError, setHistoryError] = useState(false);

  const handleAuth = useCallback(
    (err: unknown) => {
      if (isUnauthorized(err)) onUnauthorized();
      else if (isNotPartner(err)) onNotPartner();
      else return false;
      return true;
    },
    [onNotPartner, onUnauthorized]
  );

  const loadHistory = useCallback(() => {
    partnerApi
      .validations(50)
      .then((list) => {
        setHistory(list);
        setHistoryError(false);
      })
      .catch((err) => {
        if (!handleAuth(err)) setHistoryError(true);
      });
  }, [handleAuth]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = code.trim();
    if (!value || busy) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await partnerApi.validate(value));
    } catch (err) {
      if (!handleAuth(err)) setError(validateErrorText(err));
    } finally {
      setBusy(false);
      loadHistory();
    }
  };

  const again = () => {
    setResult(null);
    setError(null);
    setCode("");
    // O campo volta a aparecer no próximo quadro
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  // Nome(s) da parceira e os benefícios que ela valida
  const names = [...new Set(coupons.map((c) => c.partnerName).filter(Boolean))];

  return (
    <div className="pc-page">
      <header className="pc-head">
        <p className="pc-kicker">Área da Parceira</p>
        <h1>{names.join(" · ")}</h1>
        <ul className="pc-benefits">
          {coupons.map((c) => (
            <li key={c.couponId}>
              <strong>{c.discountLabel}</strong> {c.title}
            </li>
          ))}
        </ul>
      </header>

      {result ? (
        <ResultCard result={result} onAgain={again} />
      ) : (
        <form className="rp-card pc-form" onSubmit={submit} autoComplete="off">
          <label htmlFor="pc-code">Código da cliente</label>
          <input
            ref={inputRef}
            id="pc-code"
            className="pc-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="BIA-7KQ2MX"
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            inputMode="text"
            enterKeyHint="go"
            maxLength={40}
            aria-describedby={error ? "pc-error" : undefined}
          />
          {error && (
            <p id="pc-error" className="rp-alert" role="alert">
              {error}
            </p>
          )}
          <button className="rp-btn block pc-big" disabled={busy || !code.trim()}>
            {busy ? "Validando…" : "Validar"}
          </button>
        </form>
      )}

      <section className="pc-history" aria-labelledby="pc-history-title">
        <h2 id="pc-history-title">Últimas validações</h2>
        {historyError ? (
          <p className="rp-muted">
            Não foi possível carregar as validações.{" "}
            <button type="button" className="pc-link" onClick={loadHistory}>
              Tentar de novo
            </button>
          </p>
        ) : !history ? (
          <p className="rp-muted">Carregando…</p>
        ) : history.length === 0 ? (
          <p className="rp-muted">Nenhuma validação ainda.</p>
        ) : (
          <ul className="pc-log">
            {history.map((v, i) => (
              <li key={`${v.createdAt}-${i}`}>
                <span className="pc-log-main">
                  <strong>{v.holderName}</strong>
                  <small>
                    {formatBrasilia(v.createdAt)}
                    {coupons.length > 1 && v.couponTitle ? ` · ${v.couponTitle}` : ""}
                  </small>
                </span>
                <span className={`pc-seal ${v.result === "valid" ? "ok" : "no"}`}>{v.result === "valid" ? "Ativo" : "Inativo"}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="rp-muted pc-small">Horários de Brasília.</p>
      </section>
    </div>
  );
}

function ResultCard({ result, onAgain }: { result: ValidationResult; onAgain: () => void }) {
  const button = (
    <button type="button" className="rp-btn block pc-big pc-again" onClick={onAgain}>
      Validar outro código
    </button>
  );

  if (result.status === "valid") {
    return (
      <div className="pc-result ok" role="status" aria-live="polite">
        <p className="pc-result-title">✓ BIA Pro ativo</p>
        {result.holderName && <p className="pc-result-name">{result.holderName}</p>}
        <p className="pc-result-benefit">
          {[result.discountLabel, result.couponTitle].filter(Boolean).join(" · ")}
        </p>
        {result.rules && <p className="pc-result-rules">{result.rules}</p>}
        {button}
      </div>
    );
  }

  if (result.status === "inactive") {
    return (
      <div className="pc-result no" role="status" aria-live="polite">
        <p className="pc-result-title">BIA Pro não está ativo</p>
        {result.holderName && <p className="pc-result-name">{result.holderName}</p>}
        <p className="pc-result-benefit">O benefício vale só para assinantes com o BIA Pro ativo.</p>
        {button}
      </div>
    );
  }

  return (
    <div className="pc-result neutral" role="status" aria-live="polite">
      <p className="pc-result-title">Código não encontrado.</p>
      <p className="pc-result-benefit">Confira o código com a cliente.</p>
      {button}
    </div>
  );
}
