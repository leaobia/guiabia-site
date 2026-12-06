// Imagem padrão da prévia de links (WhatsApp, redes): 1200×630, gerada no build com o next/og (já vem no Next).
// Usada quando o empreendimento ou o evento não tem imagem própria.

import { ImageResponse } from "next/og";

export const dynamic = "force-static";

const PETALS = [
  [0, -12],
  [11.5, -3.7],
  [7, 9.7],
  [-7, 9.7],
  [-11.5, -3.7],
];

/** Flor da Bia (as mesmas pétalas do logo e da página inicial). */
const Flower = ({ size, opacity, color = "#fff" }: { size: number; opacity: number; color?: string }) => (
  <svg width={size} height={size} viewBox="-30 -30 60 60" style={{ opacity }}>
    {PETALS.map(([cx, cy]) => (
      <circle key={`${cx}${cy}`} cx={cx} cy={cy} r={9} fill={color} />
    ))}
  </svg>
);

export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "linear-gradient(140deg, #6b2fb5 0%, #4b1d80 45%, #2d0f52 100%)",
          color: "#fff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ position: "absolute", right: -120, top: -160, display: "flex" }}>
          <Flower size={620} opacity={0.1} />
        </div>
        <div style={{ position: "absolute", left: -90, bottom: -150, display: "flex" }}>
          <Flower size={360} opacity={0.08} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 96px", gap: 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            <div
              style={{
                width: 108,
                height: 108,
                borderRadius: 28,
                background: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Flower size={84} opacity={1} color="#6b2fb5" />
            </div>
            <span style={{ fontSize: 76, fontWeight: 800, letterSpacing: -2 }}>GuiaBia</span>
          </div>
          <span style={{ fontSize: 46, fontWeight: 700, lineHeight: 1.2, maxWidth: 860 }}>
            Um passo pequeno de cada vez.
          </span>
          <span style={{ fontSize: 30, color: "#e0c8f0", lineHeight: 1.35, maxWidth: 860 }}>
            Acolhimento, segurança, estudo, trabalho e uma rede de apoio entre mulheres.
          </span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
