"use client";

import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { eventsApi, errorText, isSoldOut, type PublicEvent } from "@/lib/eventos/api";
import { siteConfig } from "@/site.config";
import { ErrorMessage, Loading } from "../recrutadora/ui";
import { EventCard } from "./parts";

// Abertos primeiro (pela data); esgotados e encerrados no fim
const open = (e: PublicEvent) => e.salesOpen && !isSoldOut(e);
const order = (a: PublicEvent, b: PublicEvent) =>
  open(a) !== open(b) ? (open(a) ? -1 : 1) : Date.parse(a.startsAt) - Date.parse(b.startsAt);

export default function Eventos() {
  const [events, setEvents] = useState<PublicEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    eventsApi
      .list()
      .then((list) => {
        setError(null);
        setEvents([...list].sort(order));
      })
      .catch((err) => setError(errorText(err)));
  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="ev-page">
      <header className="ev-hero">
        <h1>Eventos para você crescer</h1>
        <p>Mentorias e encontros ao vivo com quem entende do assunto. Garanta sua vaga com Pix.</p>
      </header>

      {error ? (
        <div className="rp-stack">
          <ErrorMessage error={error} />
          <div>
            <button type="button" className="rp-btn secondary" onClick={load}>
              Tentar de novo
            </button>
          </div>
        </div>
      ) : !events ? (
        <Loading />
      ) : events.length === 0 ? (
        <div className="rp-card rp-empty">
          <Avatar size={90} state="thinking" dot={false} />
          <h2>Nenhum evento aberto agora</h2>
          <p className="rp-muted">
            Novos eventos aparecem aqui. Siga o GuiaBia no{" "}
            <a href={siteConfig.instagramUrl} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>{" "}
            para saber quando abrirem as inscrições.
          </p>
        </div>
      ) : (
        <div className="ev-grid">
          {events.map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
      )}
    </div>
  );
}
