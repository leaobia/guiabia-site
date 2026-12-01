// Separa o texto de uma vaga (colado ou lido de uma imagem) nos campos do formulário, com regras simples.
// Sem IA: procura títulos de seção ("Requisitos:", "Benefícios:"...), valores em R$, cidade/UF, CEP e
// palavras como "remoto", "híbrido" e "presencial". O que não reconhece vai para a descrição.

import type { WorkModel } from "@/lib/recrutadora/api";

export type ParsedJob = {
  title?: string;
  companyName?: string;
  description?: string;
  workModel?: WorkModel;
  location?: string;
  salaryRange?: string;
  requirements?: string;
  benefits?: string;
  /** Públicos da vaga afirmativa encontrados no texto (chaves do TAG_LABEL). */
  tags?: string[];
  /** Havia linhas de contato (e-mail, WhatsApp, "envie seu currículo"), que ficaram de fora. */
  droppedContact: boolean;
};

type Section = "title" | "company" | "description" | "requirements" | "benefits" | "salary" | "location" | "schedule" | "model" | "contact" | "info";

/** Sem acento e em minúsculas, para comparar. */
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

// Títulos de seção (comparados sem acento). A ordem importa: os mais específicos primeiro.
const HEADERS: [Section, RegExp][] = [
  ["benefits", /^(beneficios?|o que oferecemos|oferecemos|vantagens|pacote de beneficios)\b/],
  ["requirements", /^(pre[- ]?requisitos?|requisitos?( obrigatorios| desejaveis)?|qualificac(ao|oes)|exigencias?|perfil( desejado| da candidata| profissional)?|o que (buscamos|esperamos|procuramos)|necessario|desejavel|desejaveis|competencias|formacao|escolaridade|experiencia)\b/],
  ["description", /^(descricao( da vaga)?|sobre a vaga|sobre a oportunidade|atividades|principais atividades|responsabilidades|atribuicoes|funcoes|o que voce vai fazer|dia a dia)\b/],
  ["salary", /^(salario|remuneracao|faixa salarial|bolsa( auxilio)?)\b/],
  ["location", /^(local( de trabalho)?|localizacao|endereco|cidade|regiao|onde)\b/],
  ["schedule", /^(horario|jornada|escala|carga horaria|turno|regime|contratacao|tipo de contrato)\b/],
  ["model", /^(modelo( de trabalho)?|modalidade|formato( de trabalho)?)\b/],
  ["company", /^(empresa|contratante|cliente)\b/],
  ["title", /^(vaga( de| para)?|cargo|posicao|funcao|oportunidade( de| para)?)\b/],
  ["contact", /^(contato|interessad[ao]s?|como se candidatar|candidate-se|envie|enviar|mande|whats(app)?|e-?mail|telefone|tel\.?|fone|currículo|curriculo)\b/],
];

// Linhas que só anunciam a vaga, sem dizer qual é ("ESTAMOS CONTRATANDO", "#vagas"...)
const FILLER_WORDS = new Set(
  "vaga vagas urgente urgentes aberta abertas aberto disponivel disponiveis estamos contratando contrata-se contratamos temos nova novas oportunidade oportunidades emprego empregos de para venha vem trabalhar conosco faca parte do nosso time equipe we are hiring hiring atencao".split(" ")
);
/** Linhas que só anunciam a vaga, sem dizer qual é ("ESTAMOS CONTRATANDO", "VAGA URGENTE", "#vagas"). */
const isFiller = (n: string) => {
  const words = n.replace(/[^a-z0-9#+\- ]/g, " ").split(/\s+/).filter(Boolean);
  // "#vagas" às vezes é lido como "tfvagas": aceita 1-2 letras de sujeira antes da palavra
  const filler = (w: string) => w.startsWith("#") || FILLER_WORDS.has(w) || [...FILLER_WORDS].some((f) => f.length >= 5 && w.length <= f.length + 2 && w.endsWith(f));
  return words.length > 0 && words.every(filler);
};
// "Grupo Vida contrata!" -> empresa "Grupo Vida"
const HIRES = /^(.{2,60}?)\s+(contrata|esta contratando|seleciona|busca)\s*[!:.]*$/;
// Requisitos cujo título também é conteúdo ("Experiência: 1 ano"): a linha vai inteira
const KEEP_WHOLE = /^(experiencia|formacao|escolaridade|desejave|necessario|competencias)/;
const CONTACT = /@[a-z0-9-]+\.[a-z]|https?:\/\/|www\.|wa\.me|\(\d{2}\)\s?\d{4,5}-?\d{4}|\b\d{2}\s?9\d{4}-?\d{4}\b|\b9?\d{4}-\d{4}\b|envi(e|ar) (seu |o )?(curriculo|cv)|curriculo para|cv para/;

const UFS = "AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO";
const CITY_UF = new RegExp(`[A-ZÀ-Ú][A-Za-zÀ-ú' .]+?\\s*(?:-|–|/|,)\\s*(?:${UFS})\\b`);
const CEP = /\b\d{5}-?\d{3}\b/;
const MONEY = /R\$\s?\d[\d.,]*(?:\s*(?:a|até|ate|-|–|\/)\s*(?:R\$\s?)?\d[\d.,]*)?(?:\s*(?:\/\s?m[eê]s|mensais|por m[eê]s|\+\s*[A-Za-zÀ-ú ]+))?/i;

// Palavras curtas de verdade que podem abrir ou fechar uma linha (o resto é sujeira de emoji lido como letra)
const SHORT_OK = new Set(["de", "da", "do", "e", "a", "o", "em", "ou", "na", "no", "rh", "ti", "ux", "ui", "sp", "rj", "mg"]);

/** Limpa sujeira comum de leitura de imagem: marcadores, emojis lidos como letras, símbolos soltos. */
function cleanLine(raw: string) {
  let line = raw
    .replace(/[\u200b\ufeff]/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, " ") // emojis
    .replace(/^[\s|•·●▪■◆►▶➤→✓✔*\-–—>_~=%&€£?!\[\]{}"'`^°¢§]+/, "") // marcadores e símbolos no começo
    .replace(/[\s|•·●▪■◆►▶➤→*_~=%&€£\[\]{}"'`^°¢§]+$/, "") // e no fim
    .replace(/\s{2,}/g, " ")
    .trim()
    // Ícone de check/bolinha lido como "(9", "(A)", "7)", ")" ou "O" antes do texto
    .replace(/^(?:[([{]?[A-Za-z0-9]{0,2}[)\]}]\s+|\([A-Za-z0-9]{1,2}\s+|[O0Q9@©®]\s+(?=[A-ZÀ-Ú]))/, "")
    .trim();

  // Em linha de CAIXA ALTA, 1-2 letras soltas nas pontas são emoji lido errado ("é ESTAMOS CONTRATANDO! kK")
  const tokens = line.split(" ");
  const letters = line.replace(/[^A-Za-zÀ-ú]/g, "");
  const upper = letters.replace(/[^A-ZÀ-Ú]/g, "").length;
  if (tokens.length > 1 && letters.length >= 6 && upper / letters.length > 0.7) {
    // Palavra curta legítima numa linha em CAIXA ALTA também vem em maiúscula ("DE", "RH"); minúscula é sujeira
    const junk = (t: string) =>
      /^[^A-Za-zÀ-ú0-9]*[A-Za-zÀ-ú]{1,2}[^A-Za-zÀ-ú0-9]*$/.test(t) &&
      !(t === t.toUpperCase() && SHORT_OK.has(norm(t).replace(/[^a-z]/g, "")));
    while (tokens.length > 1 && junk(tokens[0])) tokens.shift();
    while (tokens.length > 1 && junk(tokens[tokens.length - 1])) tokens.pop();
    line = tokens.join(" ").replace(/^[^A-Za-zÀ-ú0-9#@(]+/, "").trim();
  }
  return line;
}

/** Linha que é só ruído de leitura ("[L) L) Lh Ed"): muitos símbolos ou nenhuma palavra de verdade. */
function isNoise(line: string) {
  const compact = line.replace(/\s/g, "");
  if (!compact) return true;
  const symbols = compact.replace(/[A-Za-zÀ-ú0-9]/g, "").length;
  if (symbols / compact.length > 0.35) return true;
  const words = line.split(/\s+/).map((w) => w.replace(/[^A-Za-zÀ-ú]/g, ""));
  return !/\d/.test(line) && !words.some((w) => w.length >= 3);
}

/** "AUXILIAR ADMINISTRATIVO" -> "Auxiliar Administrativo" (mantém siglas curtas como "TI" e "RH"). */
function titleCase(s: string) {
  if (s !== s.toUpperCase() || !/[A-ZÀ-Ú]{4}/.test(s)) return s;
  const small = new Set(["de", "da", "do", "das", "dos", "e", "em", "para", "com", "a", "o", "na", "no"]);
  return s
    .toLowerCase()
    .split(" ")
    .map((w, i) => {
      if (i > 0 && small.has(w)) return w;
      if (w.length <= 2 && /^[a-z]+$/.test(w) && i > 0) return w.toUpperCase();
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ");
}

/** É um título de seção sozinho ("Requisitos", "Principais atividades")? Usado para recuperar títulos em faixas coloridas. */
export const isSectionHeader = (text: string) => {
  const h = header(cleanLine(text));
  return !!h && h.section !== "title" && h.section !== "contact" && !h.rest;
};

/** Separa "Título: conteúdo". Devolve a seção e o que veio depois dos dois-pontos. */
function header(line: string): { section: Section; rest: string } | null {
  const n = norm(line);
  for (const [section, re] of HEADERS) {
    const m = n.match(re);
    if (!m) continue;
    const after = n.slice(m[0].length);
    // Precisa parecer título: termina aí, ou vem ":" / "-", ou a linha é curta
    const sep = after.match(/^\s*[:\-–]\s*/);
    if (sep) return { section, rest: line.slice(m[0].length + sep[0].length).trim() };
    if (!after.trim()) return { section, rest: "" };
    // "Vaga de Auxiliar..." / "Oportunidade para Vendedora": o resto é o título
    if (section === "title" && /^\s/.test(after) && /(de|para)$/.test(m[0])) return { section, rest: line.slice(m[0].length).trim() };
  }
  return null;
}

// Requisitos e benefícios: um item por linha, sem marcador (o app já coloca o marcador em cada linha)
const bullets = (lines: string[]) => lines.join("\n");

function findWorkModel(text: string): WorkModel | undefined {
  const n = norm(text);
  if (/\bhibrid[oa]\b/.test(n)) return "hybrid";
  const remote = /\b(remot[oa]|home ?office|teletrabalho|100% online)\b/.test(n);
  const onsite = /\bpresencia(l|is)\b/.test(n);
  if (remote && onsite) return "hybrid";
  if (remote) return "remote";
  if (onsite) return "presential";
  return undefined;
}

function findTags(text: string): string[] {
  const n = norm(text);
  const tags: string[] = [];
  if (/\bmaes?\b|maternidade|\bmae atipica/.test(n)) tags.push("maes");
  if (/\b(50|60)\s?\+|\b(50|60) anos|acima de (50|60)|mais de (50|60)|\bmaturidade\b|\b50 mais\b/.test(n)) tags.push("50mais");
  if (/\bpcd\b|pessoas? com deficiencia|\bdeficiencia\b/.test(n)) tags.push("pcd");
  if (/transicao de carreira|recolocacao|retorno ao mercado/.test(n)) tags.push("transicao_carreira");
  return tags;
}

export function parseJobText(input: string): ParsedJob {
  const BREAK = "\u0000"; // linha em branco: separa blocos (colunas da arte), nada é juntado por cima dela
  const lines = input
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => (l.trim() ? cleanLine(l) : BREAK))
    .filter((l) => l === BREAK || (l && !isNoise(l)))
    // Frase quebrada em duas linhas ("experiência com" / "atendimento"): junta de volta
    .reduce<string[]>((acc, l) => {
      const prev = acc[acc.length - 1];
      if (l === BREAK || prev === BREAK) {
        acc.push(l);
        return acc;
      }
      const caps = (x: string) => x.length <= 30 && !/\d/.test(x) && x === x.toUpperCase() && /[A-ZÀ-Ú]{3}/.test(x);
      // Título de seção sozinho ("Requisitos:") não recebe continuação; com conteúdo ("Requisitos: inglês e") recebe
      const prevHeader = prev ? header(prev) : null;
      const joinable = prev && !header(l) && !isFiller(norm(l)) && !(prevHeader && !prevHeader.rest) && !isFiller(norm(prev));
      // Frase continuada em minúscula, ou título em CAIXA ALTA quebrado em duas linhas ("AUXILIAR" / "ADMINISTRATIVO")
      if (joinable && ((!/[.:!?;)]$/.test(prev) && /^[a-zà-ú]/.test(l)) || (caps(prev) && caps(l) && !/[.:!?]$/.test(prev))))
        acc[acc.length - 1] = `${prev} ${l}`;
      else acc.push(l);
      return acc;
    }, [])
    .filter((l) => l !== BREAK);

  const out: ParsedJob = { droppedContact: false };
  const bucket: Record<"description" | "info" | "requirements" | "benefits" | "schedule" | "location", string[]> = {
    description: [],
    info: [],
    requirements: [],
    benefits: [],
    schedule: [],
    location: [],
  };
  let current: Section | null = null;
  let titleLine: string | null = null;
  let sectionLines = 0;
  // Rótulo sem conteúdo na mesma linha ("Horário:" / "Segunda a sexta"): a próxima linha vem com ele
  let pendingLabel: string | null = null;

  for (const line of lines) {
    const n = norm(line);
    const h = header(line);

    if (h) {
      current = h.section;
      sectionLines = 0;
      const rest = h.rest;
      if (h.section === "title") {
        if (rest && !out.title) out.title = rest;
        current = null;
      } else if (h.section === "company") {
        if (rest) out.companyName = rest;
        current = null;
      } else if (h.section === "salary") {
        if (rest) out.salaryRange = rest;
        current = rest ? null : "salary";
      } else if (h.section === "model") {
        if (rest) out.workModel = findWorkModel(rest) ?? out.workModel;
        current = null;
      } else if (h.section === "contact") {
        out.droppedContact = true;
      } else if (h.section === "schedule" && !rest) {
        pendingLabel = line.replace(/[:\-–\s]+$/, "");
        current = "info";
      } else if (rest) {
        const key = h.section === "schedule" ? "schedule" : h.section;
        // "Horário: seg a sex" vira uma linha "Horário: ..." na descrição
        const whole = h.section === "schedule" || (h.section === "requirements" && KEEP_WHOLE.test(n));
        bucket[key].push(whole ? line : rest);
        sectionLines++;
        if (h.section === "schedule") current = null;
      }
      continue;
    }

    // Contato no meio do texto: a candidatura é pelo app, então fica de fora
    if (CONTACT.test(n)) {
      out.droppedContact = true;
      continue;
    }
    if (current === "contact") continue;

    if (current === "salary") {
      out.salaryRange = line;
      current = null;
      continue;
    }

    if (current === "info" && pendingLabel) {
      bucket.info.push(`${pendingLabel}: ${line}`);
      pendingLabel = null;
      current = null;
      continue;
    }

    // Outros rótulos ("Segmento: Saúde", "Nº de vagas: 01") viram linhas de informação na descrição,
    // e encerram a seção anterior (ex.: o Local acaba quando começa "Segmento:")
    const label = current !== "requirements" && current !== "benefits" ? line.match(/^([^:\d]{2,28}):\s*(.*)$/) : null;
    if (label && label[1].trim().split(/\s+/).length <= 4) {
      if (label[2].trim()) {
        bucket.info.push(`${label[1].trim()}: ${label[2].trim()}`);
        current = null;
      } else {
        pendingLabel = label[1].trim();
        current = "info";
      }
      continue;
    }

    const hires = !out.companyName && !current ? n.match(HIRES) : null;
    if (hires) {
      out.companyName = line.slice(0, hires[1].length).trim();
      continue;
    }

    // Local tem no máximo 2 linhas (rua e cidade); o que vier depois volta para a descrição
    if (current === "location" && sectionLines >= 2) current = null;

    // Antes de qualquer seção, a primeira linha "de verdade" é o título
    if (!out.title && !current && !isFiller(n) && line.length >= 3 && line.length <= 90 && !MONEY.test(line)) {
      out.title = line;
      titleLine = line;
      continue;
    }
    if (isFiller(n)) continue;
    // Linha curta que só diz o modelo ("Home office", "Presencial") ou "Salário a combinar": já vira campo
    if (line.length <= 40 && (findWorkModel(line) || /\ba combinar\b/.test(n)) && !current) {
      if (/\ba combinar\b/.test(n) && !out.salaryRange) out.salaryRange = "A combinar";
      continue;
    }

    if (current === "description") {
      bucket.description.push(`• ${line}`); // atividades em tópicos, na ordem em que aparecem
    } else if (current && current !== "title" && current !== "company" && current !== "model" && current !== "info") {
      bucket[current as keyof typeof bucket].push(line);
      sectionLines++;
    } else {
      bucket.description.push(line);
    }
  }

  const whole = lines.join("\n");

  // Título: tira "Vaga de" e passa de CAIXA ALTA para normal
  if (out.title) {
    out.title = titleCase(out.title.replace(/^(vaga|oportunidade)\s+(de|para)\s+/i, "").replace(/[!.:]+$/, "").trim()).slice(0, 150);
  }

  // Salário: se não teve "Salário:", procura um valor em R$ no texto
  if (!out.salaryRange) {
    const m = whole.match(MONEY);
    if (m) out.salaryRange = m[0].trim();
    else if (/\ba combinar\b/i.test(whole)) out.salaryRange = "A combinar";
  }
  if (out.salaryRange) {
    // Tira a linha do salário da descrição para não repetir
    const salary = out.salaryRange;
    bucket.description = bucket.description.filter((l) => !l.includes(salary));
    bucket.info = bucket.info.filter((l) => !l.includes(salary));
    out.salaryRange = out.salaryRange.slice(0, 100);
  }

  // Local: seção "Local:" ou, se não tiver, uma linha com Cidade - UF ou CEP
  if (bucket.location.length) out.location = bucket.location.join(", ");
  else {
    const hit = lines.find((l) => l !== titleLine && (CITY_UF.test(l) || CEP.test(l)) && l.length <= 140);
    if (hit) {
      out.location = hit
        .replace(/^(local|endere[cç]o|cidade)\s*[:\-–]\s*/i, "")
        .replace(/^(trabalho\s+)?(presencial|h[ií]brido|remoto)\s+(em|no|na)\s+/i, "");
      bucket.description = bucket.description.filter((l) => l !== hit);
    }
  }
  if (out.location) out.location = out.location.slice(0, 200);

  out.workModel = out.workModel ?? findWorkModel(whole);
  // Tem endereço mas o texto não diz o modelo: provavelmente presencial (a recrutadora confere)
  if (!out.workModel && out.location) out.workModel = "presential";

  if (bucket.requirements.length) out.requirements = bullets(bucket.requirements);
  if (bucket.benefits.length) out.benefits = bullets(bucket.benefits);

  // Descrição: texto e atividades na ordem da vaga, depois as informações ("Horário: ...")
  const desc = [bucket.description.join("\n"), [...bucket.schedule, ...bucket.info].join("\n")]
    .filter((part) => part.trim())
    .join("\n\n")
    .trim();
  if (desc) out.description = desc;

  const tags = findTags(whole);
  if (tags.length) out.tags = tags;
  return out;
}

/** Quantos campos o texto preencheu (para o aviso "Preenchemos N campos"). */
export const filledCount = (p: ParsedJob) =>
  (["title", "companyName", "description", "workModel", "location", "salaryRange", "requirements", "benefits"] as const).filter((k) => p[k])
    .length + (p.tags?.length ? 1 : 0);
