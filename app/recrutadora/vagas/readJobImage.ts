// Lê o texto de uma imagem de vaga no próprio navegador (Tesseract, em português) e devolve o texto
// na ordem de leitura, pronto para o parseJobText. A imagem não é enviada a nenhum servidor; só os
// arquivos do leitor e do idioma são baixados (uma vez, depois ficam em cache no navegador).
//
// Artes de vaga costumam ter duas colunas, ícones, títulos em faixas escuras e uma manchete enorme.
// O leitor acerta bem as palavras, mas a separação das colunas dele é instável. Por isso:
// 1. leitura no modo automático, palavra por palavra, com a posição de cada uma;
// 2. linhas com um vão grande no meio (duas colunas lidas juntas) são cortadas em pedaços;
// 3. a ordem de leitura é montada pela posição (cortes pelos espaços vazios: colunas e blocos);
// 4. uma leitura em "bloco único" recupera títulos de seção em faixas coloridas que a primeira pula
//    ("Requisitos", "Principais atividades");
// 5. a linha de letra bem maior que o resto vira o título ("Vaga: ...").

import { isSectionHeader } from "./parseJobText";

type Box = { x0: number; y0: number; x1: number; y1: number };
type Seg = Box & { text: string; conf: number };

// Formato mínimo do resultado do Tesseract com { blocks: true }
type TWord = { text: string; confidence: number; bbox: Box };
type TLine = { text: string; confidence: number; bbox: Box; words: TWord[] };
type TBlock = { paragraphs: { lines: TLine[] }[] };

const letters = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");

const height = (b: Box) => b.y1 - b.y0;
const inside = (x: number, y: number, b: Box) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
};
const union = (bs: Box[]): Box => ({
  x0: Math.min(...bs.map((b) => b.x0)),
  y0: Math.min(...bs.map((b) => b.y0)),
  x1: Math.max(...bs.map((b) => b.x1)),
  y1: Math.max(...bs.map((b) => b.y1)),
});

function drawScaled(img: HTMLImageElement, longest: number) {
  const scale = longest / Math.max(img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // PNG transparente vira fundo branco
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("imagem inválida"));
    img.src = url;
  }).finally(() => setTimeout(() => URL.revokeObjectURL(url), 0)) as Promise<HTMLImageElement>;
}

/** Corta uma linha onde há um vão grande entre palavras (duas colunas lidas como uma linha só). */
function splitLine(line: TLine): Seg[] {
  const words = line.words.filter((w) => w.text.trim());
  if (!words.length) return [];
  const wordH = median(words.map((w) => height(w.bbox)));
  const groups: TWord[][] = [[words[0]]];
  for (let i = 1; i < words.length; i++) {
    const gap = words[i].bbox.x0 - words[i - 1].bbox.x1;
    if (gap > wordH * 1.6) groups.push([]);
    groups[groups.length - 1].push(words[i]);
  }
  return groups.map((g) => ({
    ...union(g.map((w) => w.bbox)),
    text: g.map((w) => w.text).join(" "),
    conf: g.reduce((s, w) => s + w.confidence, 0) / g.length,
  }));
}

/** Pedaço que é ícone ou enfeite lido como letra: confiança baixa, ou "linha" mais alta que larga. */
const isJunk = (s: Seg) => {
  const len = s.text.replace(/\s/g, "").length;
  return !len || s.conf < 55 || (len >= 3 && s.x1 - s.x0 < height(s) * 1.2);
};

/** Maior vão vazio entre intervalos (onde nenhum pedaço passa). */
function biggestGap(spans: [number, number][]): { at: number; size: number } | null {
  const sorted = [...spans].sort((a, b) => a[0] - b[0]);
  let end = sorted[0][1];
  let best: { at: number; size: number } | null = null;
  for (const [a, b] of sorted.slice(1)) {
    if (a > end && (!best || a - end > best.size)) best = { at: (a + end) / 2, size: a - end };
    end = Math.max(end, b);
  }
  return best;
}

/**
 * Ordem de leitura por cortes nos espaços vazios: separa colunas (vão vertical largo) e blocos
 * (vão horizontal), recursivamente. Colunas da esquerda para a direita, blocos de cima para baixo.
 */
function readingOrder(segs: Seg[], unit: number): Seg[] {
  if (segs.length <= 1) return segs;
  const x = biggestGap(segs.map((s) => [s.x0, s.x1]));
  if (x && x.size >= unit * 1.5) {
    return [...readingOrder(segs.filter((s) => s.x1 <= x.at), unit), ...readingOrder(segs.filter((s) => s.x0 >= x.at), unit)];
  }
  const y = biggestGap(segs.map((s) => [s.y0, s.y1]));
  if (y) {
    return [...readingOrder(segs.filter((s) => s.y1 <= y.at), unit), ...readingOrder(segs.filter((s) => s.y0 >= y.at), unit)];
  }
  return [...segs].sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
}

/**
 * Junta as leituras num texto só, na ordem de leitura. Exportado para testes.
 * - base: linhas da leitura no modo automático (com as palavras e suas posições);
 * - single: linhas da leitura em bloco único (só os títulos de seção que faltam na base são usados).
 */
export function assembleJobText(base: TLine[], single: TLine[] = []): string {
  const all = base.flatMap(splitLine);
  const segs = all.filter((s) => !isJunk(s));

  // Títulos de seção que só a leitura em bloco único achou (palavras fora de qualquer pedaço da base)
  for (const line of single) {
    const missing = line.words.filter((w) => {
      const cx = (w.bbox.x0 + w.bbox.x1) / 2;
      const cy = (w.bbox.y0 + w.bbox.y1) / 2;
      return w.text.trim() && !all.some((s) => inside(cx, cy, s));
    });
    // Tenta como título a partir de cada palavra (descarta sujeira de ícone no começo)
    for (let i = 0; i < missing.length; i++) {
      const ws = missing.slice(i);
      const text = ws.map((w) => w.text).join(" ").replace(/[:;.,]+$/, "");
      if (!isSectionHeader(text)) continue;
      segs.push({ ...union(ws.map((w) => w.bbox)), text: `${text}:`, conf: 90 });
      break;
    }
  }
  if (!segs.length) return "";

  const unit = median(segs.map(height));
  // Título: o que tem letra bem maior que o resto (a manchete da arte) vai para o topo como "Vaga:"
  const max = Math.max(...segs.map(height));
  const isTitle = (s: Seg) => height(s) >= unit * 1.6 && height(s) >= max * 0.7 && letters(s.text).length >= 4 && !isSectionHeader(s.text);
  const title = segs.filter(isTitle).sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
  const body = readingOrder(
    segs.filter((s) => !title.includes(s)),
    unit
  );

  // Linha em branco entre blocos (vão grande, volta para cima ou troca de coluna): o parse não junta por cima dela
  const out: string[] = title.length ? [`Vaga: ${title.map((s) => s.text).join(" ")}`, ""] : [];
  body.forEach((s, i) => {
    const prev = body[i - 1];
    if (prev && (s.y0 - prev.y1 > unit * 0.9 || s.y0 < prev.y0 || Math.abs(s.x0 - prev.x0) > unit * 4)) out.push("");
    out.push(s.text);
  });
  return out.join("\n");
}

const lines = (blocks: TBlock[] | null | undefined): TLine[] =>
  (blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines));

export async function readJobImage(file: File, onProgress: (p: number) => void): Promise<string> {
  const img = await loadImage(file);
  const longest = Math.max(img.naturalWidth, img.naturalHeight);
  // Prints pequenos leem melhor ampliados; imagens enormes são reduzidas
  const canvas = drawScaled(img, Math.min(3200, Math.max(1600, longest)));

  let pass = 0;
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("por", 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress((pass + m.progress) / 2);
    },
  });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: "3" as never });
    const base = lines((await worker.recognize(canvas, {}, { blocks: true })).data.blocks as TBlock[] | null);
    pass = 1;
    await worker.setParameters({ tessedit_pageseg_mode: "6" as never });
    const single = lines((await worker.recognize(canvas, {}, { blocks: true })).data.blocks as TBlock[] | null);
    return assembleJobText(base, single);
  } finally {
    await worker.terminate();
  }
}
