// Área da Parceira do Clube de Benefícios Bia PRO: a parceira entra com a própria conta do site e confere,
// no atendimento, se o código pessoal da cliente (ex.: BIA-7KQ2MX) é de uma assinante com o BIA Pro ativo.
// Usa o mesmo cliente e a mesma sessão das outras áreas do site (token no header Authorization).

import { ApiError, request } from "@/lib/recrutadora/api";

export type PartnerCoupon = {
  couponId: string;
  title: string;
  partnerName: string;
  discountLabel: string;
  rules: string | null;
};

export type ValidationStatus = "valid" | "inactive" | "not_found";

export type ValidationResult = {
  status: ValidationStatus;
  /** Primeiro nome + inicial do sobrenome (ex.: "Maria S."). Só em valid e inactive. */
  holderName?: string;
  couponTitle?: string;
  partnerName?: string;
  discountLabel?: string;
  rules?: string | null;
};

export type ValidationLog = {
  holderName: string;
  result: "valid" | "inactive";
  couponTitle: string;
  createdAt: string;
};

export const partnerApi = {
  /** Cupons que esta conta valida. Lista vazia = não é parceira. */
  me: () => request<{ coupons: PartnerCoupon[] }>("/partner/me").then((r) => r.coupons ?? []),
  /** O back normaliza o código (espaços, minúsculas, hífen opcional). */
  validate: (code: string) => request<ValidationResult>("/partner/validate", "POST", { code }),
  validations: (limit = 50) =>
    request<{ validations: ValidationLog[] }>(`/partner/validations?limit=${limit}`).then((r) => r.validations ?? []),
};

export const PARTNER_PATH = "/parceira";
export const PARTNER_LOGIN = "/parceira/entrar";

export const NOT_PARTNER_TEXT =
  "Esta conta não está cadastrada como parceira do Clube de Benefícios. Fale com a equipe BIA.";

const code = (err: unknown) => (err instanceof ApiError ? err.code : "");
const status = (err: unknown) => (err instanceof ApiError ? err.status : 0);

export const isUnauthorized = (err: unknown) => status(err) === 401;
export const isNotPartner = (err: unknown) => code(err) === "PARTNER_REQUIRED";

/** Mensagem para os erros da consulta (o 401 e o 403 de parceira são tratados à parte). */
export function validateErrorText(err: unknown) {
  if (code(err) === "RATE_LIMIT_EXCEEDED" || status(err) === 429) {
    return "Muitas consultas seguidas. Aguarde um minuto e tente de novo.";
  }
  if (code(err) === "NETWORK" || !(err instanceof ApiError) || status(err) >= 500) {
    return "Não foi possível consultar agora. Tente de novo.";
  }
  return err.message || "Não foi possível consultar agora. Tente de novo.";
}

/** "17/12/2026 às 14h32", no horário de Brasília. */
export function formatBrasilia(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const date = d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${date} às ${get("hour")}h${get("minute")}`;
}
