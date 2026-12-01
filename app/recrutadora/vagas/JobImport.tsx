"use client";

import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent } from "react";
import Icon from "../icons";
import { filledCount, parseJobText, type ParsedJob } from "./parseJobText";
import { readJobImage } from "./readJobImage";

const MAX_BYTES = 15 * 1024 * 1024;

type Result = { count: number; droppedContact: boolean; workplace: boolean };

/** Bloco opcional no topo da vaga nova: enviar a imagem da vaga ou colar o texto e preencher o formulário. */
export default function JobImport({ onApply }: { onApply: (parsed: ParsedJob) => boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [reading, setReading] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  // Miniatura da imagem escolhida, para conferir se é a vaga certa (fica só no aparelho)
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.url);
  }, [preview]);

  const apply = (source: string) => {
    const parsed = parseJobText(source);
    const count = filledCount(parsed);
    // onApply devolve se a vaga ficou presencial ou híbrida (aí vale marcar o ponto no mapa)
    const workplace = count ? onApply(parsed) : false;
    setResult({ count, droppedContact: parsed.droppedContact, workplace });
  };

  const readFile = async (file: File) => {
    setError(null);
    setResult(null);
    if (!file.type.startsWith("image/")) return setError("Escolha uma imagem (JPG, PNG ou print da tela).");
    if (file.size > MAX_BYTES) return setError("Essa imagem é muito grande. Use uma de até 15 MB.");
    setPreview({ url: URL.createObjectURL(file), name: file.name || "Imagem colada" });
    setReading(0);
    try {
      const found = (await readJobImage(file, setReading)).trim();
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
      {preview && (
        <figure className="rp-import-preview">
          <a href={preview.url} target="_blank" rel="noopener noreferrer" title="Ver a imagem em tamanho maior">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview.url} alt="Imagem da vaga enviada" />
          </a>
          <figcaption>
            <strong>{busy ? "Lendo esta imagem" : "Imagem usada no preenchimento"}</strong>
            <span>{preview.name}</span>
            <span className="rp-muted">Confira se é a vaga certa. Toque na imagem para ver maior.</span>
            {!busy && (
              <button type="button" className="rp-btn small secondary" onClick={() => fileRef.current?.click()}>
                <Icon name="camera" size={16} /> Trocar imagem
              </button>
            )}
          </figcaption>
        </figure>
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
              Preenchemos {result.count} {result.count === 1 ? "campo" : "campos"} (destacados em lilás). Agora é só revisar os
              dados de cada etapa e publicar. Se algo saiu errado, corrija o texto acima e preencha de novo.
            </>
          ) : (
            "Não reconhecemos os campos nesse texto. Copie as partes que quiser para o formulário."
          )}
          {result.droppedContact && (
            <> Deixamos de fora e-mails e telefones de contato: as candidaturas chegam pelo app.</>
          )}
        </div>
      )}
      {result && result.count > 0 && result.workplace && (
        <div className="rp-notice" role="note">
          <Icon name="pin" size={22} />
          <span>
            Vaga presencial ou híbrida: na etapa <strong>Detalhes</strong>, busque o endereço e confirme o ponto no mapa. Assim a
            vaga aparece para as candidatas que moram perto. É opcional, mas ajuda muito.
          </span>
        </div>
      )}
    </section>
  );
}
