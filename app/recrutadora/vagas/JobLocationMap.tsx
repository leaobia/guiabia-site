"use client";

import { useEffect, useRef } from "react";
import { circleMarker, map, tileLayer, type LatLng, type Map, type CircleMarker } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { JobPoint } from "@/lib/recrutadora/api";

type Props = {
  point: JobPoint | null;
  centerOn?: JobPoint;
  onSelect: (point: JobPoint) => void;
};

function toJobPoint(latLng: LatLng): JobPoint {
  const { lat, lng } = latLng.wrap();
  return { latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)) };
}

export default function JobLocationMap({ point, centerOn, onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const instance = useRef<Map | null>(null);
  const marker = useRef<CircleMarker | null>(null);
  const initialPoint = useRef(point);

  useEffect(() => {
    const saved = initialPoint.current;
    const view = map(container.current!, { scrollWheelZoom: false, maxZoom: 19 })
      .setView(saved ? [saved.latitude, saved.longitude] : [-14.2, -51.9], saved ? 17 : 4);
    instance.current = view;

    tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(view);
    view.on("click", ({ latlng }) => onSelect(toJobPoint(latlng)));

    return () => {
      view.remove();
      instance.current = null;
      marker.current = null;
    };
  }, [onSelect]);

  useEffect(() => {
    const view = instance.current;
    if (!view) return;
    marker.current?.remove();
    marker.current = point
      ? circleMarker([point.latitude, point.longitude], {
          radius: 8,
          color: "#fff",
          fillColor: "#af3459",
          fillOpacity: 1,
          interactive: false,
        }).addTo(view)
      : null;
  }, [point, onSelect]);

  useEffect(() => {
    if (centerOn) instance.current?.setView([centerOn.latitude, centerOn.longitude], 17);
  }, [centerOn]);

  return (
    <>
      <div
        ref={container}
        aria-label="Mapa do local de trabalho"
        role="region"
        className="rp-job-map"
      />
      <div>
        <button
          type="button"
          className="rp-btn secondary"
          onClick={() => {
            if (instance.current) onSelect(toJobPoint(instance.current.getCenter()));
          }}
        >
          Selecionar o centro do mapa
        </button>
      </div>
    </>
  );
}
