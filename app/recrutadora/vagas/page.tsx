"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { api, courtesyUntil, formatDate, formatDayMonthBr, JOB_STATUS_LABEL, WORK_MODEL_LABEL, type Job, type WorkModel } from "@/lib/recrutadora/api";
import Icon, { type IconName } from "../icons";
import { FounderCardEntry, FounderCardInvite, FounderGroupEntry } from "../carteirinha/Invite";
import { BILLING, usePortal, VERIFY } from "../PortalProvider";
import { AccessBlock, canManage, canPost, ErrorMessage, Loading, PortalShell, ProPerksCta, QuotaBlock } from "../ui";

const NEW_JOB = "/recrutadora/vagas/nova";
const WORK_ICON: Record<WorkModel, IconName> = { remote: "laptop", hybrid: "home", presential: "building" };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Stat({ icon, tone, value, label }: { icon: IconName; tone?: string; value: string | number; label: string }) {
  return (
    <div className={`rp-stat ${tone ?? ""}`}>
      <span className="ico"><Icon name={icon} size={22} /></span>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

export default function Vagas() {
  const { ready, user, profile, reload } = usePortal("recruiter");
  const [jobs, setJobs] = useState<Job[] | null>(null);
  // Candidaturas com status "submitted" (novas) por vaga; a lista de vagas só traz o total
  const [newByJob, setNewByJob] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Destaque: vaga sendo alterada agora e erro mostrado junto da lista
  const [featuring, setFeaturing] = useState<string | null>(null);
  const [featureError, setFeatureError] = useState<string | null>(null);
  // Filtro "Em destaque": guarda as vagas que estavam em destaque ao ligar o filtro, para a vaga
  // não sumir da tela logo depois de clicar em "Tirar destaque"
  const [onlyFeatured, setOnlyFeatured] = useState<Set<string> | null>(null);
  const allowed = canManage(profile);
  const posting = canPost(profile);

  useEffect(() => {
    if (!ready || !allowed) return;
    api.jobs().then(async (list) => {
      // Vagas em destaque primeiro (a ordem só muda ao carregar, não a cada clique)
      setJobs([...list.filter((j) => j.featured), ...list.filter((j) => !j.featured)]);
      const withApps = list.filter((j) => j.applicationsCount > 0);
      const counts = await Promise.all(
        withApps.map((j) =>
          api.applications(j.id).then(
            (apps) => [j.id, apps.filter((a) => a.status === "submitted").length] as const,
            () => [j.id, 0] as const
          )
        )
      );
      setNewByJob(Object.fromEntries(counts));
    }, (err) => setError(err.message));
  }, [ready, allowed]);

  if (!ready) return <Loading />;

  const perks = !!profile?.proJobPerks;
  const featuredJobs = profile?.featuredJobs;
  const noFeatureLeft = perks && !!featuredJobs && featuredJobs.remaining <= 0;
  const hasActive = !!jobs?.some((j) => j.status === "active");
  const FEATURE_HINT = "Tire o destaque de uma vaga para destacar outra";
  const featuredCount = jobs?.filter((j) => j.featured).length ?? 0;
  const shown = onlyFeatured ? jobs?.filter((j) => j.featured || onlyFeatured.has(j.id)) ?? [] : jobs ?? [];
  // Atalho para o filtro quando há vaga em destaque (ou o filtro já está ligado)
  const showFilter = !!jobs && jobs.length > 1 && (featuredCount > 0 || !!onlyFeatured);

  // Destacar ou tirar o destaque; o perfil é recarregado sempre (contador de destaques)
  const toggleFeatured = async (job: Job) => {
    setFeaturing(job.id);
    setFeatureError(null);
    try {
      const updated = await api.setFeatured(job.id, !job.featured);
      setJobs((list) => list?.map((j) => (j.id === job.id ? updated : j)) ?? list);
    } catch (err) {
      setFeatureError((err as Error).message);
    } finally {
      await reload().catch(() => {});
      setFeaturing(null);
    }
  };

  const company = profile?.companyName || jobs?.[0]?.companyName;
  const active = jobs?.filter((j) => j.status === "active").length ?? 0;
  const views = jobs?.reduce((s, j) => s + j.viewsCount, 0) ?? 0;
  const newApps = newByJob ? Object.values(newByJob).reduce((s, n) => s + n, 0) : null;
  const courtesy = courtesyUntil(profile);
  const free = profile?.freeJobs;
  const renew = free ? formatDayMonthBr(free.resetsAt) : "";

  return (
    <PortalShell>
      <div className="rp-stack lg">
        <section className="rp-hello">
          <Avatar size={84} state="greeting" dot={false} />
          <div className="rp-stack" style={{ gap: 4 }}>
            <h1>Olá{company ? `, ${company}` : ""}!</h1>
            <p>Que bom ter você aqui. Vamos encontrar ótimas profissionais?</p>
          </div>
          {posting ? (
            <Link className="rp-btn light" href={NEW_JOB}>
              <Icon name="plus" size={18} /> Nova vaga
            </Link>
          ) : (
            allowed && (
              <button type="button" className="rp-btn light" disabled title="Sem vagas grátis disponíveis neste mês">
                <Icon name="plus" size={18} /> Nova vaga
              </button>
            )
          )}
        </section>

        <FounderCardInvite user={user} />
        <FounderGroupEntry user={user} />
        <FounderCardEntry user={user} />
        <AccessBlock profile={profile} />
        <QuotaBlock profile={profile} />
        <ProPerksCta profile={profile} />
        {user && !user.emailVerified && (
          <p className="rp-notice">
            <Icon name="mail" size={22} />
            <span>
              Confirme seu e-mail para publicar vagas. <Link href={VERIFY}>Confirmar agora</Link>
            </span>
          </p>
        )}
        <ErrorMessage error={error} />

        {allowed && (
          <div className="rp-stats">
            <Stat icon="briefcase" value={jobs ? active : "…"} label="vagas ativas" />
            <Stat icon="sparkle" tone="coral" value={newApps ?? "…"} label="candidaturas novas" />
            <Stat icon="eye" tone="ok" value={jobs ? views : "…"} label="visualizações" />
            {profile?.unlimitedJobs ? (
              <Stat
                icon="sparkle"
                tone="ok small"
                value="Vagas ilimitadas"
                label={
                  profile.proJobPerks
                    ? "com o BIA Pro"
                    : profile.complimentary
                      ? `Recrutadora Fundadora · cortesia ${courtesy}`
                      : "sem limite no mês"
                }
              />
            ) : free && free.limit <= 0 ? (
              <Stat icon="clock" tone="gold small" value="Pausada" label="a publicação de vagas grátis" />
            ) : free ? (
              <Stat
                icon="clock"
                tone="gold"
                value={`${Math.min(free.used, free.limit)} de ${free.limit}`}
                label={`vagas grátis usadas deste mês${renew ? ` · renova em ${renew}` : ""}`}
              />
            ) : null}
          </div>
        )}

        {allowed && !jobs && !error && <Loading />}

        {jobs?.length === 0 && (
          <div className="rp-card rp-empty">
            <Avatar size={120} state="thinking" dot={false} />
            <h2>Sua primeira vaga começa aqui</h2>
            <p className="rp-muted">
              Tem muita mulher talentosa esperando uma oportunidade. Publique uma vaga e a gente leva até
              elas pelo app GuiaBia.
            </p>
            {posting && (
              <Link className="rp-btn coral" href={NEW_JOB}>
                <Icon name="plus" size={18} /> Publicar a primeira vaga
              </Link>
            )}
          </div>
        )}

        {!!jobs?.length && (
          <section className="rp-stack">
            <div className="rp-between">
              <h2>Suas vagas</h2>
              {perks && featuredJobs && (
                <span className="rp-badge featured rp-feat-count" role="status">
                  ⭐ {featuredJobs.used} de {featuredJobs.limit} destaques usados
                </span>
              )}
            </div>
            {noFeatureLeft && hasActive && (
              <p className="rp-muted" id="dica-destaque">
                {FEATURE_HINT}.
              </p>
            )}
            {!perks && !profile?.unlimitedJobs && hasActive && (
              <div className="rp-pro-cta">
                <p>
                  <Icon name="lock" size={16} />{" "}
                  <strong>
                    {featuredJobs && featuredJobs.limit > 0
                      ? `Destaque até ${featuredJobs.limit} ${featuredJobs.limit === 1 ? "vaga" : "vagas"} no topo da lista`
                      : "Destaque vagas no topo da lista"}
                  </strong>{" "}
                  com o BIA Pro.
                </p>
                <Link className="rp-btn coral small" href={BILLING}>
                  Conhecer o BIA Pro
                </Link>
              </div>
            )}
            <ErrorMessage error={featureError} />
            {showFilter && (
              <div className="rp-chips" role="group" aria-label="Filtrar vagas">
                <label className="rp-chip">
                  <input type="radio" name="filtro-vagas" checked={!onlyFeatured} onChange={() => setOnlyFeatured(null)} />
                  <span>Todas ({jobs.length})</span>
                </label>
                <label className="rp-chip">
                  <input
                    type="radio"
                    name="filtro-vagas"
                    checked={!!onlyFeatured}
                    onChange={() => setOnlyFeatured(new Set(jobs.filter((j) => j.featured).map((j) => j.id)))}
                  />
                  <span>⭐ Em destaque ({featuredCount})</span>
                </label>
              </div>
            )}
            {onlyFeatured && shown.length === 0 && (
              <p className="rp-muted">Nenhuma vaga em destaque agora.</p>
            )}
            <div className="rp-grid two">
              {shown.map((job) => {
                const fresh = newByJob?.[job.id] ?? 0;
                const detail = `/recrutadora/vagas/${job.id}`;
                return (
                  <article key={job.id} className={`rp-card rp-job ${job.status}${job.featured ? " is-featured" : ""}`}>
                    <div className="rp-between" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
                      <h3>
                        <Link className="rp-job-title" href={detail}>
                          {job.title}
                        </Link>
                      </h3>
                      <span className="rp-row" style={{ gap: 6, flexWrap: "nowrap" }}>
                        {job.featured && (
                          <span className="rp-badge featured">
                            <Icon name="sparkle" size={14} /> Destaque
                          </span>
                        )}
                        <span className={`rp-badge ${job.status}`}>{JOB_STATUS_LABEL[job.status]}</span>
                      </span>
                    </div>
                    <div className="rp-meta">
                      <span><Icon name={WORK_ICON[job.workModel]} size={16} /> {WORK_MODEL_LABEL[job.workModel]}</span>
                      {job.location && <span><Icon name="pin" size={16} /> {job.location}</span>}
                      <span><Icon name="calendar" size={16} /> {formatDate(job.createdAt)}</span>
                      <span><Icon name="eye" size={16} /> {plural(job.viewsCount, "visualização", "visualizações")}</span>
                    </div>
                    <Link href={detail} className="rp-job-count">
                      <Icon name="users" size={22} />
                      <strong>{job.applicationsCount}</strong>
                      {job.applicationsCount === 1 ? "candidata" : "candidatas"}
                      {fresh > 0 && <span className="rp-badge submitted new">{plural(fresh, "nova", "novas")}</span>}
                    </Link>
                    <div className="rp-row">
                      <Link className="rp-btn small" href={detail}>
                        Ver candidatas
                      </Link>
                      <Link className="rp-btn small secondary" href={`${detail}/editar`}>
                        <Icon name="edit" size={16} /> Editar
                      </Link>
                      {job.status === "active" &&
                        (!perks ? (
                          <Link className="rp-btn small secondary rp-feat-btn" href={BILLING} title="Recurso do BIA Pro">
                            <Icon name="lock" size={16} /> Destacar
                          </Link>
                        ) : job.proJob ? (
                          <button
                            type="button"
                            className={`rp-btn small rp-feat-btn${job.featured ? " secondary" : " gold"}`}
                            onClick={() => toggleFeatured(job)}
                            disabled={featuring === job.id || (!job.featured && noFeatureLeft)}
                            title={!job.featured && noFeatureLeft ? FEATURE_HINT : undefined}
                            aria-describedby={!job.featured && noFeatureLeft ? "dica-destaque" : undefined}
                          >
                            {featuring === job.id ? "Salvando…" : job.featured ? "Tirar destaque" : "⭐ Destacar"}
                          </button>
                        ) : null)}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </PortalShell>
  );
}
