"use client";

import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { eventsApi, errorText, type PublicEvent } from "@/lib/eventos/api";
import { siteConfig } from "@/site.config";
import { ErrorMessage, Loading } from "../recrutadora/ui";
import { EventCard } from "./parts";

export default function Eventos() {
  const [events, setEvents] = useState<PublicEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    eventsApi
      .list()
      .then((list) => {
        setError(null);
        setEvents([...list].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)));
      })
      .catch((err) => setError(errorText(err)));
  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="rp-stack lg">
      <header className="rp-stack" style={{ gap: 8 }}>
        <h1>Eventos</h1>
        <p className="rp-muted">Mentorias e encontros para mulheres. Garanta sua vaga com Pix.</p>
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
