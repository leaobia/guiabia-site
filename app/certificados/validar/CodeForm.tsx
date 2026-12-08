"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { normalizeCode } from "@/lib/certificados";

/** Campo para digitar o código do certificado; leva para /certificados/validar/[código]. */
export default function CodeForm({ initial = "", label = "Validar" }: { initial?: string; label?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = normalizeCode(code);
    if (!value) {
      setError("Digite o código que aparece no certificado.");
      return;
    }
    setError(null);
    setBusy(true);
    router.push(`/certificados/validar/${encodeURIComponent(value)}`);
  };

  return (
    <form className="cert-form" onSubmit={submit} noValidate>
      <label htmlFor="cert-code">Código de validação</label>
      <div className="cert-form-row">
        <input
          id="cert-code"
          className="rp-input"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setBusy(false);
          }}
          placeholder="Ex.: BIA-1767225600000-A1B2C3"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "cert-code-erro" : "cert-code-dica"}
        />
        <button className="rp-btn" disabled={busy}>
          {busy ? "Validando…" : label}
        </button>
      </div>
      {error ? (
        <p className="rp-field-error" id="cert-code-erro">
          {error}
        </p>
      ) : (
        <small id="cert-code-dica">O código fica no rodapé do certificado.</small>
      )}
    </form>
  );
}
