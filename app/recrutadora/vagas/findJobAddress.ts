import type { JobPoint } from "@/lib/recrutadora/api";

type PhotonFeature = {
  geometry?: { coordinates?: number[] };
  properties?: {
    name?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    state?: string;
    postcode?: string;
  };
};

export async function findJobAddress(address: string, signal: AbortSignal): Promise<{ point: JobPoint; label: string } | null> {
  const url = new URL(process.env.NEXT_PUBLIC_JOB_GEOCODER_URL || "https://photon.komoot.io/api/");
  url.searchParams.set("q", address);
  url.searchParams.set("countrycode", "BR");
  url.searchParams.set("limit", "1");
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Falha na busca de endereço");

  const data: { features?: PhotonFeature[] } = await response.json();
  const result = data.features?.[0];
  const [longitude, latitude] = result?.geometry?.coordinates ?? [];
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
      !Number.isFinite(longitude) || Math.abs(longitude) > 180) return null;

  const { street, name, housenumber, city, state, postcode } = result?.properties ?? {};
  const line = [street || name, housenumber].filter(Boolean).join(", ");
  const label = [...new Set([line, city, state, postcode].filter(Boolean))].join(" · ");
  return { point: { latitude, longitude }, label };
}
