"use client";

import { useRef, useState, type ChangeEvent, type ClipboardEvent } from "react";
import Icon from "../icons";
import { filledCount, parseJobText, type ParsedJob } from "./parseJobText";

const MAX_BYTES = 15 * 1024 * 1024;

/** Desenha a imagem com o lado maior em `longest` px, em fundo branco (PNG transparente). */
function drawScaled(bitmap: ImageBitmap, longest: number) {
  const scale = longest / Math.max(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Só as letras, sem acento, para ver se uma linha já foi lida. */
const letters = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");

/**
 * Lê o texto de uma imagem no próprio navegador (Tesseract, em português). A imagem não é enviada
 * a nenhum servidor; só os arquivos do leitor e do idioma são baixados (uma vez, depois ficam em cache).
 *
 * São duas leituras: uma no tamanho normal (texto comum) e outra com a imagem reduzida, que pega os
 * títulos em letra muito grande e grossa (o leitor costuma pular esses na leitura normal).
 */
async function readImageText(file: File, onProgress: (p: number) => void): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const longest = Math.max(bitmap.width, bitmap.height);
  // Prints pequenos leem melhor ampliados; imagens enormes são reduzidas
  const full = drawScaled(bitmap, Math.min(3200, Math.max(1600, longest)));
  const small = longest > 800 ? drawScaled(bitmap, 500) : null;

  let pass = 0;
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("por", 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status !== "recognizing text") return;
      onProgress(small ? (pass === 0 ? m.progress * 0.75 : 0.75 + m.progress * 0.25) : m.progress);
    },
  });
  try {
    let text = (await worker.recognize(full)).data.text;
    if (small) {
      pass = 1;
      const { data } = await worker.recognize(small, {}, { blocks: true });
      const have = letters(text);
      const big: string[] = [];
      for (const block of data.blocks ?? [])
        for (const paragraph of block.paragraphs) {
          // Linhas altas (letra grande) que a leitura normal não pegou
          const lines = paragraph.lines.filter((l) => {
            const tall = (l.bbox.y1 - l.bbox.y0) / small.height >= 0.04;
            const key = letters(l.text);
            return tall && key.length >= 4 && !have.includes(key);
          });
          if (lines.length) big.push(lines.map((l) => l.text.trim()).join(" "));
        }
      if (big.length) text = `${big.join("\n")}\n${text}`;
    }
    return text;
  } finally {
    bitmap.close();
    await worker.terminate();
  }
}

type Result = { count: number; droppedContact: boolean };

/** Bloco opcional no topo da vaga nova: enviar a imagem da vaga ou colar o texto e preencher o formulário. */
export default function JobImport({ onApply }: { onApply: (parsed: ParsedJob) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [reading, setReading] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const apply = (source: string) => {
    const parsed = parseJobText(source);
    const count = filledCount(parsed);
    setResult({ count, droppedContact: parsed.droppedContact });
    if (count) onApply(parsed);
  };

  const readFile = async (file: File) => {
    setError(null);
    setResult(null);
    if (!file.type.startsWith("image/")) return setError("Escolha uma imagem (JPG, PNG ou print da tela).");
    if (file.size > MAX_BYTES) return setError("Essa imagem é muito grande. Use uma de até 15 MB.");
    setReading(0);
    try {
      const found = (await readImageText(file, setReading)).trim();
      if (found.replace(/\s/g, "").length < 10) {
        setError("Não conseguimos ler texto nessa imagem. Tente um print mais nítido ou cole o texto da vaga.");
        return;
      }
      setText(found);
      apply(found);
    } catch {
      setError("Não deu para ler a imagem agora. Confira a internet e tente de novo, ou cole o texto da vaga.");
    } finally {
      setReading(null);
    }
  };

  const pickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void readFile(file);
  };

  // Colar uma imagem (Ctrl+V de um print) na caixa de texto também funciona
  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const image = [...e.clipboardData.files].find((f) => f.type.startsWith("image/"));
    if (image) {
      e.preventDefault();
      void readFile(image);
    }
  };

  const busy = reading !== null;

  if (!open) {
    return (
      <button type="button" className="rp-import-open" onClick={() => setOpen(true)}>
        <span className="ico">
          <Icon name="sparkle" size={22} />
        </span>
        <span className="txt">
          <strong>Tem a vaga em imagem ou texto?</strong>
          <span>Envie a imagem ou cole o texto e a gente preenche o formulário para você revisar. É opcional.</span>
        </span>
        <span className="go">
          Preencher <Icon name="arrowRight" size={18} />
        </span>
      </button>
    );
  }

  return (
    <section className="rp-card rp-stack rp-import" aria-labelledby="rp-import-title">
      <div className="rp-between" style={{ alignItems: "flex-start" }}>
        <div className="rp-stack" style={{ gap: 4 }}>
          <h2 id="rp-import-title">Preencher com a imagem ou o texto da vaga</h2>
          <p className="rp-muted">Opcional. Depois é só revisar os campos e publicar.</p>
        </div>
        <button type="button" className="rp-btn small secondary" onClick={() => setOpen(false)} disabled={busy}>
          Fechar
        </button>
      </div>

      <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile} />
      <button type="button" className="rp-btn block" onClick={() => fileRef.current?.click()} disabled={busy}>
        <Icon name="camera" size={18} />{" "}
        {busy ? `Lendo a imagem… ${Math.round((reading ?? 0) * 100)}%` : "Enviar imagem da vaga"}
      </button>
      {busy && (
        <div className="rp-import-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((reading ?? 0) * 100)} aria-label="Lendo a imagem">
          <span style={{ width: `${Math.max(4, (reading ?? 0) * 100)}%` }} />
        </div>
      )}
      <p className="rp-cc-privacy">
        <Icon name="check" size={18} />
        <span>A imagem é lida aqui no seu aparelho e não é enviada para o Guia BIA. A primeira leitura pode levar alguns segundos.</span>
      </p>

      <div className="rp-field">
        <label htmlFor="rp-import-text">Ou cole o texto da vaga</label>
        <small>Dica: no celular, dá para copiar o texto de uma foto segurando o dedo sobre ele.</small>
        <textarea
          id="rp-import-text"
          className="rp-input"
          rows={6}
          placeholder={"Ex.:\nAuxiliar Administrativo\nLocal: Barueri - SP\nSalário: R$ 2.300\nRequisitos:\n• Ensino médio completo"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={onPaste}
          disabled={busy}
        />
      </div>
      <div>
        <button type="button" className="rp-btn secondary" onClick={() => apply(text)} disabled={busy || !text.trim()}>
          <Icon name="edit" size={18} /> {result ? "Preencher de novo com este texto" : "Preencher o formulário"}
        </button>
      </div>

      {error && (
        <p className="rp-alert" role="alert">
          {error}
        </p>
      )}
      {result && (
        <div className={result.count ? "rp-ok" : "rp-alert"} role="status">
          {result.count ? (
            <>
              Preenchemos {result.count} {result.count === 1 ? "campo" : "campos"} (destacados em lilás). Revise tudo antes de
              publicar, inclusive a etapa Detalhes. Se algo saiu errado, corrija o texto acima e preencha de novo.
            </>
          ) : (
            "Não reconhecemos os campos nesse texto. Copie as partes que quiser para o formulário."
          )}
          {result.droppedContact && (
            <> Deixamos de fora e-mails e telefones de contato: as candidaturas chegam pelo app.</>
          )}
        </div>
      )}
    </section>
  );
}
