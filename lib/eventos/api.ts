// Eventos no site: vitrine pública e compra por Pix (só no site; no app, só a vaga gratuita do BIA Pro).
// Usa o mesmo cliente e a mesma sessão do Portal da Recrutadora (é a mesma conta do app).

import { ApiError, publicRequest, request } from "@/lib/recrutadora/api";
import { siteConfig } from "@/site.config";

export type EventFormat = "online" | "in_person";

export type PublicEvent = {
  id: string;
  title: string;
  description: string;
  bannerUrl: string | null;
  format: EventFormat;
  location: string | null;
  startsAt: string;
  endsAt: string | null;
  /** Nome da mentora (pode vir vazio). */
  mentorName?: string | null;
  priceCents: number;
  priceFormatted: string;
  totalSeats: number;
  proSeats: number;
  paidSeatsAvailable: number;
  proSeatsAvailable?: number;
  salesOpen: boolean;
  soldOut: boolean;
};

export type RegistrationStatus = "pending" | "confirmed" | "expired" | "cancelled";
export type RefundStatus = "requested" | "refunded" | "failed" | null;

export type Pix = {
  qrCode: string | null;
  qrCodeBase64: string | null;
  ticketUrl: string | null;
  expiresAt: string | null;
};

export type Registration = {
  id: string;
  eventId: string;
  kind: "paid" | "pro";
  status: RegistrationStatus;
  amountCents: number | null;
  paidAt: string | null;
  /** Só enquanto está pendente. */
  pix: Pix | null;
  refundStatus: RefundStatus;
  cancelReason: string | null;
  cancelledAt: string | null;
  canCancel: boolean;
  /** Fim do prazo de cancelamento com reembolso (null quando não há reembolso: vaga Pro ou gratuita). */
  refundDeadline: string | null;
  /** Link de acesso: aparece no dia do evento, quando é liberado. */
  meetingUrl: string | null;
  event: {
    id: string;
    title: string;
    bannerUrl: string | null;
    format: EventFormat;
    location: string | null;
    startsAt: string;
    endsAt: string | null;
    mentorName?: string | null;
    status: string;
  } | null;
  createdAt: string;
};

const id = (value: string) => encodeURIComponent(value);

export const eventsApi = {
  list: () => publicRequest<{ data: PublicEvent[] }>("/events").then((r) => r.data),
  get: (eventId: string) => publicRequest<{ data: PublicEvent }>(`/events/${id(eventId)}`).then((r) => r.data),
  /** Gera o Pix. Repetir enquanto o Pix vale devolve o mesmo (recarregar a página é seguro). */
  purchase: (eventId: string) =>
    request<{ data: Registration }>(`/events/${id(eventId)}/purchase`, "POST", {}).then((r) => r.data),
  registration: (registrationId: string) =>
    request<{ data: Registration }>(`/events/registrations/${id(registrationId)}`).then((r) => r.data),
  myRegistrations: () => request<{ data: Registration[] }>("/events/my-registrations").then((r) => r.data),
  cancel: (registrationId: string) =>
    request<{ data: Registration }>(`/events/registrations/${id(registrationId)}/cancel`, "POST", {}).then((r) => r.data),
};

/** Texto da política, igual ao combinado com o back (48 h antes ou 7 dias após a compra). */
export const CANCEL_POLICY =
  "Cancelamento com reembolso integral até 48h antes do evento ou em até 7 dias após a compra, o que for mais tarde, desde que antes do início. O link de acesso é enviado por e-mail no dia do evento e fica disponível em Meus eventos.";

const TZ = "America/Sao_Paulo";

/** "sábado, 20 de janeiro de 2027 às 19h00" no horário de Brasília. */
export function formatEventDate(iso: string | null | undefined) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  const day = d.toLocaleDateString("pt-BR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return `${day} às ${formatTime(d)}`;
}

/** "20/01/2027 às 19h00" no horário de Brasília. */
export function formatShortDate(iso: string | null | undefined) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  return `${d.toLocaleDateString("pt-BR", { timeZone: TZ })} às ${formatTime(d)}`;
}

function formatTime(d: Date) {
  const parts = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("hour")}h${get("minute")}`;
}

/** Partes da data no horário de Brasília, para a arte e as etiquetas: { day: "16", month: "DEZ", weekday: "quarta", time: "19h00" }. */
export function dateParts(iso: string | null | undefined) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return null;
  const part = (opts: Intl.DateTimeFormatOptions) => d.toLocaleDateString("pt-BR", { timeZone: TZ, ...opts }).replace(".", "");
  return {
    day: part({ day: "numeric" }),
    month: part({ month: "short" }).toUpperCase(),
    weekday: part({ weekday: "long" }).replace("-feira", ""),
    time: formatTime(d),
  };
}

/** "QUA, 16 DEZ · 19H00" (Brasília), para a linha acima do título. */
export function dateEyebrow(iso: string | null | undefined) {
  const p = dateParts(iso);
  return p ? `${p.weekday.slice(0, 3)}, ${p.day} ${p.month} · ${p.time}`.toUpperCase() : "";
}

/** Dias de calendário (Brasília) entre hoje e o evento: 0 = hoje, 1 = amanhã. */
export function daysUntil(iso: string, now = Date.now()) {
  const ymd = (ms: number) => {
    const [y, m, d] = new Date(ms).toLocaleDateString("en-CA", { timeZone: TZ }).split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((ymd(Date.parse(iso)) - ymd(now)) / 864e5);
}

export const daysLabel = (days: number) =>
  days <= 0 ? "É hoje!" : days === 1 ? "É amanhã!" : `Faltam ${days} dias`;

/* ---------- agenda (Google Agenda e arquivo .ics, sem biblioteca) ---------- */

type CalendarEvent = { id: string; title: string; startsAt: string; endsAt: string | null; format: EventFormat; location: string | null };

const HOUR = 3600e3;
/** 20261216T220000Z (UTC, como os calendários esperam). */
const utcStamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const calendarRange = (e: CalendarEvent) => {
  const start = Date.parse(e.startsAt);
  const end = e.endsAt ? Date.parse(e.endsAt) : start + HOUR; // sem término: 1 hora
  return { start, end: end > start ? end : start + HOUR };
};
const calendarPlace = (e: CalendarEvent) => (e.format === "online" ? "Online (o link chega por e-mail no dia)" : e.location ?? "");
const calendarNote = (e: CalendarEvent) =>
  `Inscrição no GuiaBia. ${e.format === "online" ? "O link de acesso chega por e-mail no dia do evento e fica em Meus eventos: " : "Detalhes em Meus eventos: "}${siteConfig.siteUrl}/eventos/meus`;

export function googleCalendarUrl(e: CalendarEvent) {
  const { start, end } = calendarRange(e);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${utcStamp(start)}/${utcStamp(end)}`,
    details: calendarNote(e),
    location: calendarPlace(e),
    ctz: TZ,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** Conteúdo do arquivo .ics (iPhone, Outlook e outros calendários). */
export function icsContent(e: CalendarEvent, now = Date.now()) {
  const { start, end } = calendarRange(e);
  // Texto no formato do iCalendar: escapa \ ; , e quebras de linha
  const text = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GuiaBia//Eventos//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.id}@guiabia.com.br`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(start)}`,
    `DTEND:${utcStamp(end)}`,
    `SUMMARY:${text(e.title)}`,
    `DESCRIPTION:${text(calendarNote(e))}`,
    `LOCATION:${text(calendarPlace(e))}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT1H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${text(e.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** Dá para comprar pelo site? (vagas Pro sobrando não contam: elas são só pelo app) */
export const canBuy = (e: PublicEvent) => e.salesOpen && !e.soldOut && e.paidSeatsAvailable > 0;
export const isSoldOut = (e: PublicEvent) => e.salesOpen && (e.soldOut || e.paidSeatsAvailable <= 0);
export const isFree = (e: { priceCents: number }) => e.priceCents === 0;

export const STATUS_LABEL: Record<RegistrationStatus, string> = {
  pending: "Aguardando pagamento",
  confirmed: "Vaga confirmada",
  expired: "Pix expirado",
  cancelled: "Cancelada",
};

export const REFUND_LABEL: Record<Exclude<RefundStatus, null>, string> = {
  requested: "Reembolso solicitado: o valor volta pelo Pix em alguns dias.",
  refunded: "Reembolso feito: o valor voltou para a conta usada no Pix.",
  failed: "O reembolso não foi concluído. Fale com a gente pelo e-mail bia.comunidade.feminina@gmail.com.",
};

/** Título curto para cada erro conhecido da compra e do cancelamento (o texto vem sempre da API). */
export function errorTitle(err: unknown) {
  const code = err instanceof ApiError ? err.code : "";
  switch (code) {
    case "EVENT_SOLD_OUT":
      return "Esgotado";
    case "ALREADY_REGISTERED":
      return "Você já tem vaga neste evento";
    case "EVENT_SALES_CLOSED":
      return "Inscrições encerradas";
    case "REGISTRATION_IN_PROGRESS":
      return "Inscrição em andamento";
    case "EVENT_NOT_FOUND":
      return "Evento não encontrado";
    case "REFUND_WINDOW_CLOSED":
      return "Prazo de reembolso encerrado";
    case "REFUND_FAILED":
      return "O reembolso não deu certo agora";
    case "EVENT_PAYMENTS_UNAVAILABLE":
      return "Venda indisponível";
    default:
      return "Não foi possível continuar";
  }
}

export const errorCode = (err: unknown) => (err instanceof ApiError ? err.code : "");
export const errorText = (err: unknown) =>
  err instanceof Error && err.message ? err.message : "Algo deu errado. Tente de novo em alguns minutos.";
