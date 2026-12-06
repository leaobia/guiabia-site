"use client";

import { useState } from "react";

/** Botão que copia um texto (código Pix ou chave) e confirma na tela. */
export default function CopyButton({
  text,
  label,
  ghost = false,
  className,
  icon,
}: {
  text: string;
  label: string;
  ghost?: boolean;
  /** Classe do botão (padrão: os botões da página Apoie). */
  className?: string;
  icon?: React.ReactNode;
}) {
  const [done, setDone] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Navegador sem acesso à área de transferência: seleciona um campo temporário e copia
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 2500);
  };

  return (
    <button type="button" className={className ?? (ghost ? "btn ghost-dark" : "btn solid")} onClick={copy}>
      {icon}
      <span aria-live="polite">{done ? "Copiado!" : label}</span>
    </button>
  );
}
