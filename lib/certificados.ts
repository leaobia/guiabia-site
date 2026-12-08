// Validação pública de certificados (cursos e eventos): GET /certificates/validate/:código.
// Essa rota responde { success, data }; no 404 (ou success: false) o certificado não existe.

type BaseCertificate = {
  id: string;
  validationCode: string;
  issuedAt: string;
  workloadHours: number;
  /** Nome de quem recebeu o certificado (o back passa a mandar; pode não vir). */
  holderName?: string | null;
};

export type CourseCertificate = BaseCertificate & { type: "course"; courseTitle: string | null };

export type EventCertificate = BaseCertificate & {
  type: "event";
  eventTitle: string;
  mentorName: string | null;
  eventStartsAt: string;
  eventEndsAt: string;
  durationMinutes: number;
};

export type Certificate = CourseCertificate | EventCertificate;

export type Validation = { status: "valid"; certificate: Certificate } | { status: "not_found" } | { status: "error" };

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "https://bia-back-end-mu.vercel.app/api/v1")
  .replace(/\/+$/, "")
  .replace(/(\/api\/v1)?$/, "/api/v1");

/** Código como a pessoa digitou, sem espaços e em maiúsculas (os códigos são "BIA-123…-ABC123"). */
export const normalizeCode = (code: string) => code.replace(/\s+/g, "").toUpperCase();

export async function validateCertificate(rawCode: string): Promise<Validation> {
  const code = normalizeCode(rawCode);
  if (!code) return { status: "not_found" };
  try {
    const res = await fetch(`${API_URL}/certificates/validate/${encodeURIComponent(code)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) return { status: "not_found" };
    if (!res.ok) return { status: "error" };
    const body = (await res.json().catch(() => null)) as { success?: boolean; data?: Certificate | null } | null;
    if (!body || body.success === false || !body.data) return { status: "not_found" };
    return { status: "valid", certificate: body.data };
  } catch {
    return { status: "error" };
  }
}

export const hoursLabel = (hours: number) => (hours === 1 ? "1 hora" : `${hours} horas`);
