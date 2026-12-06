"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api } from "@/lib/recrutadora/api";
import { ErrorMessage, Field, formValues, Loading, Success, useFieldErrors } from "../../recrutadora/ui";
import { nextFromUrl, useAccount } from "../AccountProvider";
import { AuthBox } from "../Shell";

/** Confirmação do e-mail por código (a compra exige). Depois volta para a página do ?next=. */
export default function VerificarEmail() {
  const { ready, user, justRegistered, reload } = useAccount("user");
  const router = useRouter();
  const fields = useFieldErrors();
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const requested = useRef(false);

  const sendCode = async () => {
    setError(null);
    try {
      setInfo((await api.requestEmailCode()).message);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  useEffect(() => {
    if (!ready || !user) return;
    if (user.emailVerified) {
      router.replace(nextFromUrl());
      return;
    }
    // O cadastro já dispara o e-mail; quem chega por outro caminho (ex.: na hora de pagar) recebe um código agora
    if (!justRegistered && !requested.current) {
      requested.current = true;
      void sendCode();
    }
  }, [ready, user, justRegistered, router]);

  if (!ready || !user || user.emailVerified) return <Loading />;

  const confirm = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = formValues(e.currentTarget);
    if (!fields.check(v, { code: { required: true, pattern: [/^\d{6}$/, "O código tem 6 números."] } })) return;
    setBusy(true);
    setError(null);
    try {
      await api.confirmEmailCode(v.code.trim());
      await reload();
      router.replace(nextFromUrl());
    } catch (err) {
      if (!fields.fromApi(err)) setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <AuthBox
      title="Confirme seu e-mail"
      intro={
        <>
          Para comprar, confirme seu e-mail. Digite o código de 6 dígitos que enviamos para <strong>{user.email}</strong>.
        </>
      }
    >
      <form className="rp-stack" onSubmit={confirm} onInput={fields.clearOnInput} noValidate>
        {info && <Success>{info}</Success>}
        <ErrorMessage error={error} />
        <Field label="Código" name="code" required error={fields.errors.code}>
          <input className="rp-input rp-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} />
        </Field>
        <button className="rp-btn block" disabled={busy}>
          {busy ? "Confirmando…" : "Confirmar e continuar"}
        </button>
      </form>
      <button type="button" className="rp-btn secondary block" onClick={sendCode}>
        Enviar novo código
      </button>
      <p className="rp-muted" style={{ textAlign: "center" }}>
        Não chegou? Confira a caixa de spam.
      </p>
    </AuthBox>
  );
}
