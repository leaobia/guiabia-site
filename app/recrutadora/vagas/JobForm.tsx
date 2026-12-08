"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  TAG_LABEL,
  WORK_MODEL_LABEL,
  type Job,
  type JobInput,
  type JobPoint,
  type JobStatus,
  type WorkModel,
} from "@/lib/recrutadora/api";
import Icon from "../icons";
import { BILLING } from "../PortalProvider";
import { findJobAddress } from "./findJobAddress";
import JobImport from "./JobImport";
import type { ParsedJob } from "./parseJobText";
import { ErrorMessage, Field, RequiredNote, useFieldErrors, type Rules } from "../ui";

const JobLocationMap = dynamic(() => import("./JobLocationMap"), {
  ssr: false,
  loading: () => <p role="status">Carregando mapa…</p>,
});

type Props = {
  initial?: Job;
  defaultCompany?: string;
  submitLabel: string;
  onSubmit: (data: JobInput) => Promise<void>;
  /**
   * Vaga Pro: link externo e WhatsApp liberados. Na criação vem do perfil (proJobPerks, só assinante BIA Pro;
   * a Fundadora não tem); na edição, da própria vaga (proJob), porque a vaga mantém o tipo com que foi
   * publicada. O destaque é outra coisa: a recrutadora escolhe em "Suas vagas".
   */
  pro: boolean;
  /** Mostra a chamada para o BIA Pro (a conta não é assinante BIA Pro). */
  upgrade: boolean;
};

type Values = {
  title: string;
  companyName: string;
  description: string;
  workModel: WorkModel;
  location: string;
  salaryRange: string;
  requirements: string;
  benefits: string;
  applyUrl: string;
  whatsapp: string;
  status: JobStatus;
};

const DESCRIPTION_MIN = 10;

/**
 * Itens de requisitos/benefícios: uma linha por item, sem marcador no começo ("•", "-", "*"…),
 * porque o app já coloca o marcador em cada linha (senão aparece duplicado).
 */
const listItems = (text: string) =>
  text
    .split("\n")
    .map((l) => l.replace(/^\s*(?:[•·●▪■◦►▶➤✓✔*]+|[-–—](?=\s))\s*/, "").trim())
    .filter(Boolean);

const STEPS: { title: string; rules: Partial<Record<keyof Values, Rules>> }[] = [
  {
    title: "Sobre",
    rules: {
      title: { required: true, min: 3, max: 150 },
      companyName: { required: true, min: 2, max: 100 },
      description: { required: true, min: DESCRIPTION_MIN },
      workModel: { required: true },
    },
  },
  {
    title: "Detalhes",
    rules: {
      applyUrl: { url: true, max: 500 },
      whatsapp: { pattern: [/^\+?[\d\s().-]{10,20}$/, "Digite o WhatsApp com DDD, como (11) 91234-5678."] },
    },
  },
];

// O e-mail de contato (contactEmail) continua fora do portal. Link externo (applyUrl) e WhatsApp só na vaga Pro;
// na vaga grátis a candidatura é pelo app e esses campos ficam bloqueados (e não são enviados).
const DETAIL_FIELDS = ["location", "latitude", "longitude", "salaryRange", "requirements", "benefits", "applyUrl", "whatsapp", "affirmativeTags", "status"];
/** Etapa onde fica o campo (para abrir a etapa certa quando a API recusa um campo). */
const stepOf = (field: string) =>
  DETAIL_FIELDS.includes(field) ? 1 : Math.max(0, STEPS.findIndex((s) => field in s.rules));

export default function JobForm({ initial, defaultCompany, submitLabel, onSubmit, pro, upgrade }: Props) {
  const editing = !!initial;
  const fields = useFieldErrors();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tags, setTags] = useState<string[]>(initial?.affirmativeTags ?? ["geral"]);
  const [v, setV] = useState<Values>({
    title: initial?.title ?? "",
    companyName: initial?.companyName ?? defaultCompany ?? "",
    description: initial?.description ?? "",
    workModel: initial?.workModel ?? "remote",
    location: initial?.location ?? "",
    salaryRange: initial?.salaryRange ?? "",
    requirements: initial?.requirements ?? "",
    benefits: initial?.benefits ?? "",
    applyUrl: initial?.applyUrl ?? "",
    whatsapp: initial?.whatsapp ?? "",
    status: initial?.status ?? "active",
  });

  const [confirmed, setConfirmed] = useState<{ point: JobPoint; address: string } | null>(() =>
    typeof initial?.latitude === "number" && Number.isFinite(initial.latitude) &&
    typeof initial?.longitude === "number" && Number.isFinite(initial.longitude)
      ? { point: { latitude: initial.latitude, longitude: initial.longitude }, address: (initial.location ?? "").trim() }
      : null,
  );
  const [draftPoint, setDraftPoint] = useState<JobPoint | null>(null);
  const [suggestion, setSuggestion] = useState<Awaited<ReturnType<typeof findJobAddress>>>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const search = useRef<AbortController | null>(null);
  useEffect(() => () => search.current?.abort(), []);
  const [pointCleared, setPointCleared] = useState(false);
  // Campos preenchidos pela imagem/texto da vaga: ficam destacados até a recrutadora mexer neles
  const [auto, setAuto] = useState<Set<string>>(() => new Set());
  const input = (key: string) => `rp-input${auto.has(key) ? " rp-auto" : ""}`;
  const [pointError, setPointError] = useState<string | null>(null);
  const hasWorkplace = v.workModel !== "remote";
  const address = v.location.trim();
  const needsConfirmation = !!confirmed && confirmed.address !== address;

  const cancelSearch = useCallback(() => {
    search.current?.abort();
    search.current = null;
    setSearching(false);
    setSearchError(null);
  }, []);

  const selectPoint = useCallback((point: JobPoint) => {
    cancelSearch();
    setDraftPoint(point);
    setPointError(null);
  }, [cancelSearch]);

  const findAddress = async () => {
    if (!address || search.current) return;
    const request = new AbortController();
    search.current = request;
    setSearching(true);
    setSearchError(null);
    const timeout = window.setTimeout(() => request.abort(), 10000);
    try {
      const result = await findJobAddress(address, request.signal);
      if (search.current !== request) return;
      if (!result) {
        setSearchError("Endereço não encontrado. Confira o CEP, a rua, o número e a cidade, ou marque o ponto no mapa.");
        return;
      }
      setSuggestion(result);
      setDraftPoint(result.point);
      setPointError(null);
    } catch {
      if (search.current === request) {
        setSearchError("A busca está indisponível. Tente novamente ou marque o ponto no mapa.");
      }
    } finally {
      window.clearTimeout(timeout);
      if (search.current === request) {
        search.current = null;
        setSearching(false);
      }
    }
  };

  const clearPoint = () => {
    cancelSearch();
    setSuggestion(null);
    setConfirmed(null);
    setDraftPoint(null);
    setPointCleared(true);
    setPointError(null);
    fields.setErrors(({ latitude: _lat, longitude: _lng, ...rest }) => rest);
  };

  const set = (key: keyof Values) => (e: { target: { value: string } }) => {
    setV((prev) => ({ ...prev, [key]: e.target.value }));
    if (key === "workModel" && e.target.value === "remote") cancelSearch();
    if (key === "location" && e.target.value.trim() !== address) {
      cancelSearch();
      setSuggestion(null);
      setDraftPoint(null);
      setPointError(null);
    }
    if (fields.errors[key]) fields.setErrors(({ [key]: _, ...rest }) => rest);
    if (auto.has(key)) setAuto((prev) => new Set([...prev].filter((k) => k !== key)));
  };

  /** Preenche com o que veio da imagem ou do texto colado; o que não foi encontrado fica como está. */
  const applyImport = (p: ParsedJob) => {
    const keys = (["title", "companyName", "description", "workModel", "location", "salaryRange", "requirements", "benefits"] as const).filter(
      (k) => p[k]
    );
    // Campos que a leitura anterior preencheu e esta não achou voltam a ficar vazios (não sobra nada da outra vaga)
    const stale = [...auto].filter((k) => !keys.includes(k as (typeof keys)[number]) && k !== "workModel" && k !== "affirmativeTags");
    setV((prev) => ({
      ...prev,
      ...Object.fromEntries(stale.map((k) => [k, k === "companyName" ? defaultCompany ?? "" : ""])),
      ...Object.fromEntries(keys.map((k) => [k, p[k]])),
    }));
    if (p.tags?.length) setTags(p.tags);
    else if (auto.has("affirmativeTags")) setTags(["geral"]);
    setAuto(new Set([...keys, ...(p.tags?.length ? ["affirmativeTags"] : [])]));
    fields.setErrors({});
    // Endereço novo: o ponto do mapa precisa ser buscado e confirmado de novo
    if (keys.includes("location")) {
      cancelSearch();
      setSuggestion(null);
      setDraftPoint(null);
      setPointError(null);
    }
    setStep(0);
    return (p.workModel ?? v.workModel) !== "remote";
  };
  // "Geral" e as opções específicas se excluem: marcar uma desmarca a outra; sem nenhuma, volta para Geral
  const toggleTag = (tag: string) =>
    setTags((prev) => {
      if (prev.includes(tag)) {
        const rest = prev.filter((t) => t !== tag);
        return rest.length ? rest : ["geral"];
      }
      return tag === "geral" ? ["geral"] : [...prev.filter((t) => t !== "geral"), tag];
    });

  /** Valida as etapas até `last`; se alguma falhar, vai para ela e mostra os erros. */
  const checkUpTo = (last: number) => {
    for (let i = 0; i <= last; i++) {
      if (!fields.check(v, STEPS[i].rules as Record<string, Rules>)) {
        setStep(i);
        return false;
      }
    }
    return true;
  };

  const goTo = (target: number) => {
    if (target > step && !checkUpTo(Math.min(target - 1, STEPS.length - 1))) return;
    setStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (busy || searching) return;
    if (!editing && step < STEPS.length - 1) return goTo(step + 1);
    if (!checkUpTo(STEPS.length - 1)) return;
    if (hasWorkplace && (needsConfirmation || draftPoint)) {
      setPointError("Confirme o ponto para este endereço ou remova o ponto antes de salvar.");
      goTo(1);
      return;
    }

    const clearSavedPoint = pointCleared ||
      (!hasWorkplace && (initial?.latitude != null || initial?.longitude != null));
    const coordinates = hasWorkplace && confirmed
      ? confirmed.point
      : clearSavedPoint ? { latitude: null, longitude: null } : {};

    const t = (s: string) => s.trim();
    const data: JobInput = {
      ...coordinates,
      title: t(v.title),
      companyName: t(v.companyName),
      description: t(v.description),
      workModel: v.workModel,
      affirmativeTags: tags.length ? tags : ["geral"],
    };
    // Na edição, "" apaga o campo; na criação, campo vazio nem vai
    for (const k of ["requirements", "benefits", "salaryRange", "location"] as const) {
      const value = k === "requirements" || k === "benefits" ? listItems(v[k]).join("\n") : t(v[k]);
      if (value || editing) data[k] = value;
    }
    // Link e WhatsApp só vão na vaga Pro (na vaga grátis a API recusa com PLAN_FEATURE_REQUIRED)
    if (pro) {
      for (const k of ["applyUrl", "whatsapp"] as const) {
        const value = t(v[k]);
        if (value || editing) data[k] = value;
      }
    }
    if (editing && initial?.status !== "archived") data.status = v.status;

    setBusy(true);
    setError(null);
    try {
      await onSubmit(data);
    } catch (err) {
      if (fields.fromApi(err)) {
        const failed = Object.keys((err as { fields: Record<string, string> }).fields)[0];
        setStep(stepOf(failed));
      } else {
        setError((err as Error).message);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      setBusy(false);
    }
  };

  const descLength = v.description.trim().length;
  const isLast = step === STEPS.length - 1;

  return (
    <div className="rp-editor">
      <form className="rp-stack lg" onSubmit={submit} noValidate>
        {pro && (editing ? initial?.featured : true) && (
          <p className="rp-notice rp-featured-note">
            <Icon name="sparkle" size={22} />
            <span>
              {editing
                ? "Esta vaga está em destaque, no topo da lista."
                : "Vaga Pro: depois de publicar, você escolhe em Suas vagas quais ficam em destaque, no topo da lista."}
            </span>
          </p>
        )}
        {!editing && <JobImport onApply={applyImport} />}
        <ol className="rp-steps" aria-label="Etapas">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => goTo(i)}
                aria-current={i === step ? "step" : undefined}
                className={i < step ? "done" : undefined}
              >
                <span className="num">{i < step ? <Icon name="check" size={16} /> : i + 1}</span>
                <span className="txt">{s.title}</span>
              </button>
            </li>
          ))}
        </ol>

        <ErrorMessage error={error} />

        {step === 0 && (
          <section className="rp-card rp-form-grid">
            <div className="rp-stack" style={{ gap: 4 }}>
              <h2>Sobre a vaga</h2>
              <RequiredNote />
            </div>
            <Field label="Título da vaga" name="title" required error={fields.errors.title}>
              <input className={input("title")} maxLength={150} placeholder="Ex.: Assistente administrativa" value={v.title} onChange={set("title")} />
            </Field>
            <Field label="Empresa" name="companyName" required hint="Vem do seu perfil; pode trocar só nesta vaga." error={fields.errors.companyName}>
              <input className={input("companyName")} maxLength={100} value={v.companyName} onChange={set("companyName")} />
            </Field>
            <Field
              label="Descrição"
              name="description"
              required
              hint="Mínimo 10 caracteres. Conte o dia a dia, as responsabilidades e o que a vaga oferece."
              error={fields.errors.description}
            >
              <textarea className={input("description")} rows={7} value={v.description} onChange={set("description")} />
            </Field>
            <span className={`rp-count${descLength < DESCRIPTION_MIN ? " low" : ""}`} style={{ marginTop: -12 }}>
              {descLength} {descLength === 1 ? "caractere" : "caracteres"}
              {descLength < DESCRIPTION_MIN && ` · faltam ${DESCRIPTION_MIN - descLength}`}
            </span>
            <fieldset className="rp-fieldset">
              <legend>
                Modelo de trabalho <span className="req" style={{ color: "var(--coral-deep)" }} aria-hidden="true">*</span>
              </legend>
              <div className={`rp-chips${auto.has("workModel") ? " rp-auto" : ""}`}>
                {(Object.keys(WORK_MODEL_LABEL) as WorkModel[]).map((m) => (
                  <label key={m} className="rp-chip">
                    <input type="radio" name="workModel" value={m} checked={v.workModel === m} onChange={set("workModel")} />
                    <span>{WORK_MODEL_LABEL[m]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </section>
        )}

        {step === 1 && (
          <section className="rp-card rp-form-grid">
            <div className="rp-stack" style={{ gap: 4 }}>
              <h2>Detalhes</h2>
              <p className="rp-muted">Tudo aqui é opcional, mas vagas completas recebem mais candidaturas.</p>
            </div>
            <div className="rp-form-grid two">
              <Field
                label="Local"
                name="location"
                hint={hasWorkplace ? "Inclua rua, número, cidade, UF e CEP." : "Ex.: São Paulo, SP"}
                error={fields.errors.location}
              >
                <input
                  className={input("location")}
                  placeholder={hasWorkplace ? "Av. Paulista, 1578, São Paulo, SP, 01310-200" : undefined}
                  value={v.location}
                  onChange={set("location")}
                  onKeyDown={(event) => {
                    if (hasWorkplace && event.key === "Enter" && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      if (!busy) void findAddress();
                    }
                  }}
                />
              </Field>
              <Field label="Faixa salarial" name="salaryRange" hint="Ex.: R$ 3.000 a R$ 4.000" error={fields.errors.salaryRange}>
                <input className={input("salaryRange")} value={v.salaryRange} onChange={set("salaryRange")} />
              </Field>
            </div>
            {hasWorkplace && (
              <section className="rp-stack" aria-label="Ponto no mapa">
                <h3>Ponto no mapa <span className="rp-muted" style={{ fontWeight: 600, fontSize: ".9rem" }}>(opcional)</span></h3>
                {!confirmed && !draftPoint && (
                  <div className="rp-notice" role="note">
                    <Icon name="pin" size={22} />
                    <span>
                      Vaga presencial ou híbrida? Busque o endereço e confirme o ponto exato no mapa. Com ele, a vaga aparece para
                      as candidatas que moram perto.
                    </span>
                  </div>
                )}
                <div>
                  <button type="button" className="rp-btn secondary" onClick={findAddress} disabled={!address || searching || busy}>
                    {searching ? "Buscando endereço…" : "Buscar endereço no mapa"}
                  </button>
                </div>
                <p className="rp-muted">Confira a sugestão ou clique no mapa para ajustar. Depois, confirme o ponto.</p>
                <ErrorMessage error={searchError} />
                {(pointError || fields.errors.latitude || fields.errors.longitude) && (
                  <ErrorMessage error={pointError || fields.errors.latitude || fields.errors.longitude} />
                )}
                <p className="rp-muted" role="status">
                  {draftPoint ? draftPoint === suggestion?.point && suggestion.label
                    ? `Sugestão do mapa: ${suggestion.label}`
                    : "Ponto selecionado. Confirme para usar este local." :
                    needsConfirmation ? "O endereço mudou. Selecione e confirme o ponto para o novo endereço." :
                    confirmed ? "Ponto confirmado." : "Nenhum ponto selecionado."}
                </p>
                <JobLocationMap
                  point={draftPoint ?? confirmed?.point ?? null}
                  centerOn={suggestion?.point}
                  onSelect={selectPoint}
                />
                <div className="rp-row">
                  {draftPoint && (
                    <button type="button" className="rp-btn secondary" onClick={() => {
                      setConfirmed({ point: draftPoint, address });
                      setDraftPoint(null);
                      setPointCleared(false);
                      setPointError(null);
                      fields.setErrors(({ latitude: _lat, longitude: _lng, ...rest }) => rest);
                    }}>
                      Confirmar ponto
                    </button>
                  )}
                  {(confirmed || draftPoint) && (
                    <button type="button" className="rp-btn secondary" onClick={clearPoint}>
                      Remover ponto
                    </button>
                  )}
                </div>
              </section>
            )}
            <Field label="Requisitos" name="requirements" hint="Um item por linha. O app já coloca o marcador em cada item." error={fields.errors.requirements}>
              <textarea className={input("requirements")} rows={4} value={v.requirements} onChange={set("requirements")} />
            </Field>
            <Field label="Benefícios" name="benefits" hint="Um item por linha." error={fields.errors.benefits}>
              <textarea className={input("benefits")} rows={3} value={v.benefits} onChange={set("benefits")} />
            </Field>
            <fieldset className="rp-fieldset">
              <legend>Vaga afirmativa para</legend>
              <div className={`rp-chips${auto.has("affirmativeTags") ? " rp-auto" : ""}`}>
                {Object.entries(TAG_LABEL).map(([value, label]) => (
                  <label key={value} className="rp-chip">
                    <input type="checkbox" checked={tags.includes(value)} onChange={() => toggleTag(value)} />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className={`rp-fieldset rp-pro-fields${pro ? "" : " locked"}`}>
              <legend>
                Candidatura fora do app{pro ? " (opcional)" : ""}
              </legend>
              {!pro && (
                <p className="rp-pro-lock">
                  <Icon name="lock" size={18} />
                  <span>Recurso do BIA Pro. Nas vagas grátis, as candidatas se candidatam pelo app.</span>
                </p>
              )}
              <div className="rp-form-grid two">
                <Field
                  label="Link para candidatura"
                  name="applyUrl"
                  hint={pro ? "Página de inscrição da empresa. Começa com https://" : undefined}
                  error={fields.errors.applyUrl}
                >
                  <input
                    className="rp-input"
                    type="url"
                    inputMode="url"
                    placeholder={pro ? "https://" : "Recurso do BIA Pro"}
                    value={pro ? v.applyUrl : ""}
                    onChange={set("applyUrl")}
                    disabled={!pro}
                  />
                </Field>
                <Field label="WhatsApp" name="whatsapp" hint={pro ? "Com DDD." : undefined} error={fields.errors.whatsapp}>
                  <input
                    className="rp-input"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder={pro ? "(11) 91234-5678" : "Recurso do BIA Pro"}
                    value={pro ? v.whatsapp : ""}
                    onChange={set("whatsapp")}
                    disabled={!pro}
                  />
                </Field>
              </div>
              {!pro && upgrade && (
                <div className="rp-pro-cta">
                  <p>
                    <strong>Com o BIA Pro:</strong> link externo, WhatsApp, perguntas eliminatórias e destaque de vagas no
                    topo da lista.
                  </p>
                  <Link className="rp-btn coral small" href={BILLING}>
                    Conhecer o BIA Pro
                  </Link>
                </div>
              )}
              {!pro && !upgrade && editing && (
                <p className="rp-muted">
                  Esta vaga foi publicada sem as vantagens do BIA Pro. As vagas que você publicar agora já saem com link
                  externo e WhatsApp, e podem ser destacadas.
                </p>
              )}
            </fieldset>
            {editing && initial?.status !== "archived" && (
              <fieldset className="rp-fieldset">
                <legend>Situação da vaga</legend>
                <div className="rp-chips">
                  {(["active", "closed"] as JobStatus[]).map((s) => (
                    <label key={s} className="rp-chip">
                      <input type="radio" name="status" value={s} checked={v.status === s} onChange={set("status")} />
                      <span>{s === "active" ? "Aberta para candidaturas" : "Encerrada"}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          </section>
        )}

        <div className="rp-between">
          {step > 0 ? (
            <button type="button" className="rp-btn secondary" onClick={() => goTo(step - 1)}>
              <Icon name="arrowLeft" size={18} /> Voltar
            </button>
          ) : (
            <span />
          )}
          <div className="rp-row">
            {!isLast && (
              <button type="button" className={`rp-btn${editing ? " secondary" : ""}`} onClick={() => goTo(step + 1)}>
                Próximo <Icon name="arrowRight" size={18} />
              </button>
            )}
            {(isLast || editing) && (
              <button type="submit" className="rp-btn" disabled={busy || searching}>
                {busy ? "Salvando…" : submitLabel}
              </button>
            )}
          </div>
        </div>
      </form>

      <JobPreview v={v} tags={tags} featured={!!initial?.featured} />
    </div>
  );
}

/** Como a vaga aparece para as usuárias no app (aproximação do card do app). */
function JobPreview({ v, tags, featured }: { v: Values; tags: string[]; featured: boolean }) {
  const company = v.companyName.trim() || "Sua empresa";
  return (
    <aside className="rp-preview-wrap" aria-label="Prévia da vaga no app">
      <span className="rp-preview-label">
        <Icon name="eye" size={16} /> Prévia no app
      </span>
      <div className="rp-phone">
        <div className="rp-phone-screen">
          <div className="rp-phone-bar">
            <img src="/logo.svg" alt="" width={22} height={22} style={{ borderRadius: 6 }} /> Vagas
          </div>
          <div className="rp-app-card">
            {featured && (
              <span className="rp-badge featured" style={{ justifySelf: "start" }}>
                <Icon name="sparkle" size={14} /> Destaque
              </span>
            )}
            <div className="rp-row" style={{ flexWrap: "nowrap" }}>
              <span className="rp-app-logo">{company.charAt(0).toUpperCase()}</span>
              <div style={{ minWidth: 0 }}>
                <h4 className={v.title.trim() ? undefined : "placeholder"}>{v.title.trim() || "Título da vaga"}</h4>
                <p className="rp-muted" style={{ fontSize: ".88rem" }}>{company}</p>
              </div>
            </div>
            <div className="rp-row" style={{ gap: 6 }}>
              <span className="rp-pill"><Icon name="laptop" size={14} /> {WORK_MODEL_LABEL[v.workModel]}</span>
              {v.location.trim() && <span className="rp-pill"><Icon name="pin" size={14} /> {v.location.trim()}</span>}
              {v.salaryRange.trim() && <span className="rp-pill"><Icon name="money" size={14} /> {v.salaryRange.trim()}</span>}
            </div>
            {tags.filter((t) => t !== "geral").length > 0 && (
              <div className="rp-row" style={{ gap: 6 }}>
                {tags.filter((t) => t !== "geral").map((t) => (
                  <span key={t} className="rp-badge coral">{TAG_LABEL[t]}</span>
                ))}
              </div>
            )}
            <div className="rp-app-section">
              <b>Descrição</b>
              <p className={`rp-pre${v.description.trim() ? "" : " placeholder"}`}>
                {v.description.trim() || "A descrição da vaga aparece aqui."}
              </p>
            </div>
            {v.requirements.trim() && (
              <div className="rp-app-section">
                <b>Requisitos</b>
                <p className="rp-pre">{listItems(v.requirements).map((l) => `• ${l}`).join("\n")}</p>
              </div>
            )}
            {v.benefits.trim() && (
              <div className="rp-app-section">
                <b>Benefícios</b>
                <p className="rp-pre">{listItems(v.benefits).map((l) => `• ${l}`).join("\n")}</p>
              </div>
            )}
            <span className="rp-app-btn">Quero me candidatar</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
