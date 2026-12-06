"use client";

// Troca de senha para quem compra eventos: mesmas rotas da API do portal, com texto geral.
// No fim volta para /eventos/entrar mantendo o ?next= (o evento ou o pagamento de onde a pessoa saiu).

import { useState, type FormEvent } from "react";
import { api } from "@/lib/recrutadora/api";
import { ErrorMessage, Field, formValues, Loading, Success, useFieldErrors } from "../../recrutadora/ui";
import { LOGIN, useAccount } from "../AccountProvider";
import { AuthBox, NextLink } from "../Shell";

type Step = "email" | "code" | "done";
const CODE_RULE = { required: true, pattern: [/^\d{6}$/, "O código tem 6 números."] as [RegExp, string] };

export default function EsqueciASenha() {
  const { ready } = useAccount("guest");
  const fields = useFieldErrors();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!ready) return <Loading />;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      if (!fields.fromApi(err)) setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const sendCode = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = formValues(e.currentTarget);
    if (!fields.check(v, { email: { required: true, email: true } })) return;
    void run(async () => {
      const r = await api.forgotPassword(v.email.trim());
      setEmail(v.email.trim());
      setInfo(r.message);
      setStep("code");
    });
  };

  const reset = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = formValues(e.currentTarget);
    const ok = fields.check(v, {
      code: CODE_RULE,
      newPassword: { required: true, min: 8 },
      confirm: { required: true, same: ["newPassword", "As senhas não são iguais."] },
    });
    if (!ok) return;
    void run(async () => {
      await api.resetPassword(email, v.code.trim(), v.newPassword);
      setStep("done");
    });
  };

  if (step === "done") {
    return (
      <AuthBox title="Senha trocada!" intro="Agora é só entrar com a nova senha. Ela vale também no app GuiaBia.">
        <Success>Pronto! Sua senha foi trocada.</Success>
        <NextLink to={LOGIN} className="rp-btn block">
          Entrar
        </NextLink>
      </AuthBox>
    );
  }

  if (step === "code") {
    return (
      <AuthBox title="Crie uma nova senha" intro={info ?? `Enviamos um código para ${email}.`}>
        <form className="rp-stack" onSubmit={reset} onInput={fields.clearOnInput} noValidate>
          <ErrorMessage error={error} />
          <Field label="Código de 6 dígitos" name="code" required hint="Confira também a caixa de spam." error={fields.errors.code}>
            <input className="rp-input rp-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} />
          </Field>
          <Field label="Nova senha" name="newPassword" required hint="Mínimo 8 caracteres." error={fields.errors.newPassword}>
            <input className="rp-input" type="password" autoComplete="new-password" />
          </Field>
          <Field label="Repita a nova senha" name="confirm" required error={fields.errors.confirm}>
            <input className="rp-input" type="password" autoComplete="new-password" />
          </Field>
          <button className="rp-btn block" disabled={busy}>
            {busy ? "Salvando…" : "Trocar senha"}
          </button>
        </form>
        <button type="button" className="rp-btn secondary block" onClick={() => setStep("email")}>
          Usar outro e-mail
        </button>
      </AuthBox>
    );
  }

  return (
    <AuthBox
      title="Esqueceu sua senha?"
      intro="É a mesma conta do app GuiaBia. Informe o seu e-mail e enviamos um código para você criar uma nova senha."
    >
      <form className="rp-stack" onSubmit={sendCode} onInput={fields.clearOnInput} noValidate>
        <ErrorMessage error={error} />
        <Field label="E-mail" name="email" required error={fields.errors.email}>
          <input className="rp-input" type="email" autoComplete="email" defaultValue={email} />
        </Field>
        <button className="rp-btn block" disabled={busy}>
          {busy ? "Enviando…" : "Enviar código"}
        </button>
      </form>
      <p className="rp-muted" style={{ textAlign: "center" }}>
        Lembrou? <NextLink to={LOGIN}>Voltar para entrar</NextLink>
      </p>
    </AuthBox>
  );
}
