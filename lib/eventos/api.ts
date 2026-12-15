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
  /** Preço no cartão (Checkout Pro). null = só Pix. Programa: o menor entre os tipos de inscrição públicos. */
  cardPriceCents?: number | null;
  cardPriceFormatted?: string | null;
  /** Parcelas no cartão (12 no pacote, 1 no avulso e no evento comum). 0 = sem cartão. */
  cardMaxInstallments?: number;
  totalSeats: number;
  proSeats: number;
  paidSeatsAvailable: number;
  proSeatsAvailable?: number;
  salesOpen: boolean;
  soldOut: boolean;
  /** standard: 48 h antes ou 7 dias após a compra; withdrawal_only: só 7 dias após a compra (depois, por e-mail). */
  refundPolicy?: RefundPolicy;
  /** Programa: evento com vários encontros, vendido por tipos de inscrição. Evento comum: false. */
  isProgram?: boolean;
  /** Encontros do programa, em ordem de data (vazio no evento comum). */
  sessions?: EventSession[];
  /** Tipos de inscrição visíveis para quem pediu (os só por convite aparecem só para a convidada logada). */
  offers?: EventOffer[];
};

export type RefundPolicy = "standard" | "withdrawal_only";

export type EventSession = {
  id: string;
  position: number;
  startsAt: string;
  endsAt: string;
  rescheduledAt: string | null;
};

/** Vagas e prazo de um encontro dentro do avulso. */
export type OfferSession = {
  sessionId: string;
  position: number;
  startsAt: string;
  endsAt: string;
  salesCloseAt: string;
  salesOpen: boolean;
  seatsAvailable: number;
};

/** Tipo de inscrição: program = pacote (todos os encontros); session = avulso (um encontro). */
export type EventOffer = {
  id: string;
  name: string;
  scope: "program" | "session";
  priceCents: number;
  priceFormatted: string;
  /** Preço no cartão; null = só Pix. */
  cardPriceCents?: number | null;
  cardPriceFormatted?: string | null;
  /** 12 no pacote, 1 no avulso; 0 sem cartão. */
  cardMaxInstallments?: number;
  inviteOnly: boolean;
  requiresClearance: boolean;
  seats: number;
  /** Pacote: prazo da venda (no avulso fica em cada encontro). */
  salesCloseAt: string | null;
  salesOpen: boolean;
  seatsAvailable: number;
  /** Avulso: vagas e prazo de cada encontro. Pacote: null. */
  sessions: OfferSession[] | null;
};

export type PaymentMethod = "pix" | "card";

export type PurchaseOptions = { offerId?: string; sessionId?: string; paymentMethod?: PaymentMethod };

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
  /** pix ou card; null em vaga gratuita ou Pro. */
  paymentMethod?: PaymentMethod | null;
  /** Só enquanto está pendente. */
  pix: Pix | null;
  /** Cartão pendente: o checkout do Mercado Pago (para ir ou voltar a ele). */
  checkoutUrl?: string | null;
  /** Até quando a vaga fica segurada esperando o pagamento (Pix ou cartão). */
  holdExpiresAt?: string | null;
  /** Cartão: parcelas e total pago (com o acréscimo do parcelamento). */
  installments?: number | null;
  totalPaidCents?: number | null;
  refundStatus: RefundStatus;
  cancelReason: string | null;
  cancelledAt: string | null;
  canCancel: boolean;
  /** Fim do prazo de cancelamento com reembolso (null quando não há reembolso: vaga Pro ou gratuita). */
  refundDeadline: string | null;
  /** Link de acesso: aparece no dia do evento, quando é liberado. */
  meetingUrl: string | null;
  /** Programa: tipo de inscrição comprado. Evento comum: null. */
  offer?: { id: string; name: string; scope: "program" | "session" } | null;
  /** Avulso: o encontro comprado. */
  session?: EventSession | null;
  /** Programa: encontro atual ou próximo da inscrição (null quando todos já passaram). */
  nextSession?: EventSession | null;
  /** O tipo de inscrição exige liberação da mentora antes do link. */
  requiresClearance?: boolean;
  clearedAt?: string | null;
  /** Link da ficha de entrada do programa (quando a mentora pede uma). */
  intakeFormUrl?: string | null;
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
    isProgram?: boolean;
    intakeFormUrl?: string | null;
    /** Encontros que a inscrição cobre: todos no pacote, um no avulso. */
    sessions?: EventSession[];
  } | null;
  createdAt: string;
};

const id = (value: string) => encodeURIComponent(value);

export const eventsApi = {
  list: () => publicRequest<{ data: PublicEvent[] }>("/events").then((r) => r.data),
  get: (eventId: string) => publicRequest<{ data: PublicEvent }>(`/events/${id(eventId)}`).then((r) => r.data),
  /** Com login: o pacote só por convite aparece para quem foi convidada. */
  getSignedIn: (eventId: string) => request<{ data: PublicEvent }>(`/events/${id(eventId)}`).then((r) => r.data),
  /**
   * Gera o Pix. Repetir enquanto o Pix vale devolve o mesmo (recarregar a página é seguro).
   * Programa: offerId e, no avulso, sessionId. Evento comum: sem nada (corpo vazio, como sempre).
   */
  purchase: (eventId: string, opts: PurchaseOptions = {}) => {
    const body: PurchaseOptions = {};
    if (opts.offerId) body.offerId = opts.offerId;
    if (opts.offerId && opts.sessionId) body.sessionId = opts.sessionId;
    // Pix é o padrão do back: só manda a forma de pagamento no cartão (o corpo do Pix fica como sempre)
    if (opts.paymentMethod === "card") body.paymentMethod = "card";
    return request<{ data: Registration }>(`/events/${id(eventId)}/purchase`, "POST", body).then((r) => r.data);
  },
  registration: (registrationId: string) =>
    request<{ data: Registration }>(`/events/registrations/${id(registrationId)}`).then((r) => r.data),
  myRegistrations: () => request<{ data: Registration[] }>("/events/my-registrations").then((r) => r.data),
  cancel: (registrationId: string) =>
    request<{ data: Registration }>(`/events/registrations/${id(registrationId)}/cancel`, "POST", {}).then((r) => r.data),
};

/** Texto da política, igual ao combinado com o back (48 h antes ou 7 dias após a compra). */
export const CANCEL_POLICY =
  "Cancelamento com reembolso integral até 48h antes do evento ou em até 7 dias após a compra, o que for mais tarde, desde que antes do início. O link de acesso é enviado por e-mail no dia do evento e fica disponível em Meus eventos.";

export const SUPPORT_EMAIL = "bia.comunidade.feminina@gmail.com";

/** Política dos programas com reembolso só pelo arrependimento (7 dias após a compra, antes do início). */
export const WITHDRAWAL_POLICY = `Cancelamento com reembolso integral pelo botão em Meus eventos só nos 7 dias após a compra e antes do início (do 1º encontro, no pacote; do encontro escolhido, no avulso). Depois disso, o pedido de reembolso é feito pelo e-mail ${SUPPORT_EMAIL}.`;

export const cancelPolicy = (e: { refundPolicy?: RefundPolicy }) =>
  e.refundPolicy === "withdrawal_only" ? WITHDRAWAL_POLICY : CANCEL_POLICY;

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

/** "sábado, 20 de janeiro de 2027, das 19h00 às 21h00" (Brasília). Término em outro dia: data completa. */
export function formatSessionDate(startsAt: string, endsAt: string | null | undefined) {
  const start = formatEventDate(startsAt);
  const s = new Date(startsAt);
  const e = endsAt ? new Date(endsAt) : null;
  if (!start || !e || Number.isNaN(e.getTime())) return start;
  const sameDay = s.toLocaleDateString("pt-BR", { timeZone: TZ }) === e.toLocaleDateString("pt-BR", { timeZone: TZ });
  if (!sameDay) return `${start} até ${formatEventDate(endsAt)}`;
  return `${start.replace(/ às \d{2}h\d{2}$/, "")}, das ${formatTime(s)} às ${formatTime(e)}`;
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

export type CalendarEvent = { id: string; title: string; startsAt: string; endsAt: string | null; format: EventFormat; location: string | null };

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

/** Conteúdo do arquivo .ics (iPhone, Outlook e outros calendários). Programa: um item por encontro. */
export function icsContent(events: CalendarEvent | CalendarEvent[], now = Date.now()) {
  const list = Array.isArray(events) ? events : [events];
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GuiaBia//Eventos//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...list.flatMap((e) => icsEvent(e, now)),
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

function icsEvent(e: CalendarEvent, now: number) {
  const { start, end } = calendarRange(e);
  // Texto no formato do iCalendar: escapa \ ; , e quebras de linha
  const text = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  return [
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
  ];
}

/** Itens de agenda de uma inscrição: os encontros que ela cobre (programa) ou o próprio evento. */
export function calendarItems(e: NonNullable<Registration["event"]>): CalendarEvent[] {
  if (!e.isProgram || !e.sessions?.length) return [e];
  const total = e.sessions.length;
  return e.sessions.map((s) => ({
    id: s.id,
    title: total > 1 || s.position > 1 ? `${e.title} (encontro ${s.position})` : e.title,
    startsAt: s.startsAt,
    endsAt: s.endsAt,
    format: e.format,
    location: e.location,
  }));
}

/** Dá para comprar pelo site? (vagas Pro sobrando não contam: elas são só pelo app) */
export const canBuy = (e: PublicEvent) => e.salesOpen && !e.soldOut && e.paidSeatsAvailable > 0;
export const isSoldOut = (e: PublicEvent) => e.salesOpen && (e.soldOut || e.paidSeatsAvailable <= 0);
export const isFree = (e: { priceCents: number }) => e.priceCents === 0;

/* ---------- programas (eventos com encontros) ---------- */

export const isProgramEvent = (e: PublicEvent) => !!e.isProgram && (e.sessions?.length ?? 0) > 0;

/** Data do 1º encontro (programa) ou do evento. */
export const firstStart = (e: PublicEvent) => (isProgramEvent(e) ? e.sessions![0].startsAt : e.startsAt);

/**
 * Tipos de inscrição à venda agora: o pacote some quando a venda dele fecha; o avulso fica enquanto
 * algum encontro ainda está à venda.
 */
export const offersOnSale = (e: PublicEvent) => (e.offers ?? []).filter((o) => o.salesOpen);

export const offerSoldOut = (o: EventOffer) => o.salesOpen && o.seatsAvailable <= 0;

/** Algum tipo de inscrição à venda e com vaga. */
export const programBuyable = (e: PublicEvent) => offersOnSale(e).some((o) => o.seatsAvailable > 0);

/** Link da ficha de entrada, só se vier preenchido com um endereço http(s). */
export function intakeFormLink(r: Registration) {
  const url = (r.intakeFormUrl ?? r.event?.intakeFormUrl ?? "").trim();
  return /^https?:\/\//i.test(url) ? url : null;
}

/* ---------- cartão ---------- */

type CardPriced = { priceCents: number; cardPriceCents?: number | null; cardPriceFormatted?: string | null; cardMaxInstallments?: number };

/** Aceita cartão: tem preço no cartão e é pago. Sem isso, só Pix (como sempre). */
export const hasCard = (p: CardPriced | null | undefined) =>
  !!p && p.priceCents > 0 && p.cardPriceCents != null && !!p.cardPriceFormatted && (p.cardMaxInstallments ?? 0) > 0;

/** "R$ 164,90 no cartão, até 12x com acréscimo" ou "R$ 54,90 no cartão" (à vista). */
export const cardLabel = (p: CardPriced) =>
  (p.cardMaxInstallments ?? 1) > 1
    ? `${p.cardPriceFormatted} no cartão, até ${p.cardMaxInstallments}x com acréscimo`
    : `${p.cardPriceFormatted} no cartão`;

/** "R$ 149,90 no Pix · R$ 164,90 no cartão, até 12x com acréscimo". */
export const bothPricesLabel = (p: CardPriced & { priceFormatted: string }) => `${p.priceFormatted} no Pix · ${cardLabel(p)}`;

/** "no cartão em 3x" / "no cartão à vista" / "no Pix", para a inscrição. */
export function paidWithLabel(r: Registration) {
  if (r.paymentMethod === "card") {
    const n = r.installments ?? 1;
    return n > 1 ? `no cartão em ${n}x` : "no cartão à vista";
  }
  return r.paymentMethod === "pix" ? "no Pix" : "";
}

/** Texto do reembolso conforme a forma de pagamento. */
export function refundLabel(r: Registration) {
  if (!r.refundStatus) return "";
  if (r.paymentMethod !== "card") return REFUND_LABEL[r.refundStatus];
  if (r.refundStatus === "requested") return "Reembolso solicitado: o estorno aparece na fatura do cartão usado na compra.";
  if (r.refundStatus === "refunded") return "Reembolso feito: o valor foi estornado no cartão usado na compra.";
  return REFUND_LABEL.failed;
}

export const seatsLabel = (n: number) => (n === 1 ? "Resta 1 vaga" : `Restam ${n} vagas`);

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
    case "OFFER_NOT_FOUND":
      return "Esta inscrição precisa de convite";
    case "CARD_NOT_AVAILABLE":
      return "Esta opção só aceita Pix";
    case "OFFER_REQUIRED":
      return "Escolha o tipo de inscrição";
    case "SESSION_REQUIRED":
    case "SESSION_NOT_FOUND":
      return "Escolha o encontro";
    default:
      return "Não foi possível continuar";
  }
}

export const errorCode = (err: unknown) => (err instanceof ApiError ? err.code : "");

/**
 * Texto do erro da compra. O back responde OFFER_NOT_FOUND quando o tipo de inscrição é só por convite
 * e o e-mail da conta não foi convidado (ou a opção saiu do ar): aqui o texto diz o que fazer.
 */
export function purchaseErrorText(err: unknown) {
  if (errorCode(err) === "OFFER_NOT_FOUND") {
    return "Esta opção é só para quem recebeu o convite. Entre com o e-mail convidado ou escolha outro tipo de inscrição na página do evento.";
  }
  return errorText(err);
}
export const errorText = (err: unknown) =>
  err instanceof Error && err.message ? err.message : "Algo deu errado. Tente de novo em alguns minutos.";
