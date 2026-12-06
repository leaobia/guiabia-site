import type { Metadata } from "next";
import type { PublicEvent } from "@/lib/eventos/api";
import { siteConfig } from "@/site.config";
import EventDetail from "./EventDetail";

type Props = { params: Promise<{ id: string }> };

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "https://bia-back-end-mu.vercel.app/api/v1")
  .replace(/\/+$/, "")
  .replace(/(\/api\/v1)?$/, "/api/v1");

/** Só para o título e a prévia do link (WhatsApp); a página carrega os dados atualizados no navegador. */
async function getEvent(id: string): Promise<PublicEvent | null> {
  try {
    const res = await fetch(`${API_URL}/events/${encodeURIComponent(id)}`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    return ((await res.json()) as { data?: PublicEvent }).data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const event = await getEvent(id);
  if (!event) return { title: "Evento | GuiaBia" };
  const title = `${event.title} | Eventos GuiaBia`;
  const description = event.description.replace(/\s+/g, " ").trim().slice(0, 160);
  const images = [event.bannerUrl && /^https?:\/\//i.test(event.bannerUrl) ? event.bannerUrl : siteConfig.defaultOgImage];
  return {
    title,
    description,
    openGraph: { title, description, url: `${siteConfig.siteUrl}/eventos/${encodeURIComponent(id)}`, siteName: "GuiaBia", images, type: "website" },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  return <EventDetail id={id} />;
}
