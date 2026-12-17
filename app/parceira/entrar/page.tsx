"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import PasswordInput from "@/components/PasswordInput";
import { PARTNER_PATH } from "@/lib/parceira/api";
import { api, readSession, saveSession } from "@/lib/recrutadora/api";
import { ErrorMessage, Field, formValues, Loading, useFieldErrors } from "../../recrutadora/ui";

/** Login da parceira (a mesma conta do site e do app). Depois de entrar, volta para a Área da Parceira. */
export default function EntrarParceira() {
  const router = useRouter();
  const fields = useFieldErrors();
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (readSession()) router.replace(PARTNER_PATH);
    else setChecking(false);
  }, [router]);

  if (checking) return <Loading />;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = formValues(e.currentTarget);
    setError(null);
    if (!fields.check(v, { email: { required: true, email: true }, password: { required: true } })) return;
    setBusy(true);
    try {
      saveSession(await api.login(v.email.trim(), v.password));
      router.replace(PARTNER_PATH);
    } catch (err) {
      if (!fields.fromApi(err)) setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="pc-auth rp-card rp-stack">
      <h1>Área da Parceira</h1>
      <p className="rp-muted">Entre com a conta cadastrada no Clube de Benefícios Bia PRO para validar os códigos das clientes.</p>
      <form className="rp-stack" onSubmit={submit} onInput={fields.clearOnInput} noValidate>
        <ErrorMessage error={error} />
        <Field label="E-mail" name="email" required error={fields.errors.email}>
          <input className="rp-input" type="email" autoComplete="email" />
        </Field>
        <Field label="Senha" name="password" required error={fields.errors.password}>
          <PasswordInput autoComplete="current-password" />
        </Field>
        <button className="rp-btn block pc-big" disabled={busy}>
          {busy ? "Entrando…" : "Entrar"}
        </button>
      </form>
      <p className="rp-muted" style={{ textAlign: "center" }}>
        <Link href="/eventos/esqueci-a-senha">Esqueci a senha</Link>
      </p>
    </div>
  );
}
