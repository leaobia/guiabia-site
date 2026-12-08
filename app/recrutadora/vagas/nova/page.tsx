"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError, loadCompanyName, type JobInput } from "@/lib/recrutadora/api";
import Icon from "../../icons";
import { HOME, usePortal, VERIFY } from "../../PortalProvider";
import { AccessBlock, canManage, canPost, Loading, PortalShell, ProPerksCta, QuotaBlock, quotaText } from "../../ui";
import JobForm from "../JobForm";
import { handleAccessError } from "../errors";

export default function NovaVaga() {
  const { ready, user, profile, reload } = usePortal("recruiter");
  const router = useRouter();
  const [company, setCompany] = useState<string | null>(null);
  const unverified = ready && !!user && !user.emailVerified;
  const allowed = canPost(profile);
  // A API recusou por falta de vaga grátis: mantém o formulário (com a mensagem) e mostra a chamada do Pro
  const [limitMessage, setLimitMessage] = useState<string | null>(null);

  useEffect(() => {
    if (unverified) router.replace(VERIFY);
  }, [unverified, router]);

  // Empresa vem preenchida com o nome do perfil (editável no formulário)
  useEffect(() => {
    if (ready && allowed && !unverified) loadCompanyName(profile).then(setCompany);
  }, [ready, allowed, unverified]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready || unverified) return <Loading />;

  const create = async (data: JobInput) => {
    try {
      const job = await api.createJob(data);
      // Atualiza o contador de vagas grátis antes de sair da tela
      await reload().catch(() => {});
      router.push(`/recrutadora/vagas/${job.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.code === "FREE_JOBS_LIMIT_REACHED") {
        // Atualiza o contador; o formulário mostra a mensagem da API e mantém o que foi preenchido
        setLimitMessage(err.message);
        await reload().catch(() => {});
        throw err;
      }
      if (!(await handleAccessError(err, router.push, reload))) throw err;
    }
  };

  return (
    <PortalShell>
      <div className="rp-stack lg">
        <Link href={HOME} className="rp-back">
          <Icon name="arrowLeft" size={18} /> Voltar para as vagas
        </Link>
        <div className="rp-stack" style={{ gap: 6 }}>
          <h1>Nova vaga</h1>
          <p className="rp-muted">Em dois passos. Ao lado, você vê como a vaga aparece no app.</p>
        </div>
        {!canManage(profile) ? (
          <AccessBlock profile={profile} />
        ) : !allowed && !limitMessage ? (
          <>
            <QuotaBlock profile={profile} />
            <div>
              <Link className="rp-btn secondary" href={HOME}>
                Voltar para as vagas
              </Link>
            </div>
          </>
        ) : company === null ? (
          <Loading />
        ) : (
          <>
            {limitMessage ? (
              <QuotaBlock profile={profile} />
            ) : (
              !profile?.unlimitedJobs &&
              quotaText(profile) && (
                <p className="rp-notice">
                  <Icon name="clock" size={22} />
                  <span>{quotaText(profile)}.</span>
                </p>
              )
            )}
            <ProPerksCta profile={profile} />
            <JobForm
              submitLabel="Publicar vaga"
              defaultCompany={company}
              onSubmit={create}
              pro={!!profile?.proJobPerks}
              upgrade={!profile?.proJobPerks}
            />
          </>
        )}
      </div>
    </PortalShell>
  );
}
