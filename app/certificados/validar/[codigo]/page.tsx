import Link from "next/link";
import { hoursLabel, normalizeCode, validateCertificate, type Certificate } from "@/lib/certificados";
import { formatEventDate } from "@/lib/eventos/api";
import { formatDateBr } from "@/lib/recrutadora/api";
import CodeForm from "../CodeForm";

type Props = { params: Promise<{ codigo: string }> };

// Sempre consulta na hora (um certificado pode ser emitido ou deixar de valer)
export const dynamic = "force-dynamic";

const ShieldIcon = ({ ok }: { ok: boolean }) => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ok ? "M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z M8.5 12l2.5 2.5 4.5-5" : "M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z M9.5 9.5l5 5 M14.5 9.5l-5 5"} />
  </svg>
);

/** Linhas do certificado: curso (nome e carga horária) ou evento (nome, mentora, data e carga horária). */
function Details({ c }: { c: Certificate }) {
  const rows: [string, string][] = [];
  if (c.type === "event") {
    rows.push(["Evento", c.eventTitle]);
    if (c.mentorName?.trim()) rows.push(["Mentora", c.mentorName.trim()]);
    rows.push(["Data", `${formatEventDate(c.eventStartsAt)} (horário de Brasília)`]);
  } else {
    rows.push(["Curso", c.courseTitle?.trim() || "Curso do GuiaBia"]);
  }
  rows.push(["Carga horária", hoursLabel(c.workloadHours)]);
  const issued = formatDateBr(c.issuedAt);
  if (issued) rows.push(["Emitido em", issued]);
  rows.push(["Código", c.validationCode]);
  return (
    <dl className="cert-data">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function ResultadoValidacao({ params }: Props) {
  const { codigo } = await params;
  let raw = codigo;
  try {
    raw = decodeURIComponent(codigo);
  } catch {} // "%" solto no endereço: usa como veio
  const code = normalizeCode(raw);
  const result = await validateCertificate(code);

  return (
    <div className="cert-page">
      {result.status === "valid" ? (
        <section className="rp-card cert-card" aria-labelledby="cert-title">
          <div className="cert-head">
            <span className="cert-icon ok">
              <ShieldIcon ok />
            </span>
            <span className="cert-badge ok">Certificado válido</span>
            <h1 id="cert-title">
              {result.certificate.type === "event" ? "Certificado de participação em evento" : "Certificado de conclusão de curso"}
            </h1>
            {result.certificate.holderName?.trim() && (
              <p className="cert-holder">
                Emitido para <strong>{result.certificate.holderName.trim()}</strong>
              </p>
            )}
          </div>
          <Details c={result.certificate} />
          <p className="rp-muted cert-note">Este certificado foi emitido pelo GuiaBia e é autêntico.</p>
        </section>
      ) : (
        <section className="rp-card cert-card" aria-labelledby="cert-title" role="alert">
          <div className="cert-head">
            <span className="cert-icon bad">
              <ShieldIcon ok={false} />
            </span>
            <h1 id="cert-title">
              {result.status === "not_found" ? "Certificado não encontrado ou inválido." : "Não foi possível validar agora"}
            </h1>
            <p className="rp-muted">
              {result.status === "not_found"
                ? `Confira se o código "${code}" foi digitado exatamente como aparece no certificado.`
                : "Tente de novo em alguns minutos."}
            </p>
          </div>
        </section>
      )}

      <section className="rp-card cert-card cert-again" aria-label="Validar outro certificado">
        <h2>{result.status === "error" ? "Tentar de novo" : "Validar outro certificado"}</h2>
        <CodeForm initial={result.status === "valid" ? "" : code} label={result.status === "error" ? "Tentar de novo" : "Validar"} />
        <p className="rp-muted cert-note">
          <Link href="/certificados/validar">Página de validação</Link>
        </p>
      </section>
    </div>
  );
}
