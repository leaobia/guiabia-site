"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, type Job, type JobInput } from "@/lib/recrutadora/api";
import Icon from "../../../icons";
import { HOME, usePortal } from "../../../PortalProvider";
import { AccessBlock, canManage, ErrorMessage, Loading, PortalShell } from "../../../ui";
import { useConfirm } from "../../../ConfirmDialog";
import JobForm from "../../JobForm";
import { handleAccessError } from "../../errors";

export default function EditarVaga() {
  const { id } = useParams<{ id: string }>();
  const { ready, profile, reload } = usePortal("recruiter");
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [closing, setClosing] = useState(false);
  const [dialog, confirm] = useConfirm();
  const allowed = canManage(profile);

  useEffect(() => {
    if (!ready || !allowed) return;
    api.job(id).then(setJob, (err) => setError(err.message));
  }, [ready, allowed, id]);

  if (!ready) return <Loading />;
  const detail = `/recrutadora/vagas/${id}`;

  const save = async (data: JobInput) => {
    try {
      await api.updateJob(id, data);
      // Encerrar pela edição libera o destaque: atualiza o contador
      await reload().catch(() => {});
      router.push(detail);
    } catch (err) {
      if (!(await handleAccessError(err, router.push, reload))) throw err;
    }
  };

  // "Excluir" (no back, arquivar): some do app e da lista para sempre. Antes, oferece encerrar, que dá para desfazer.
  const archive = async () => {
    const ok = await confirm({
      title: `Excluir a vaga "${job?.title ?? ""}"?`,
      message: (
        <ul className="rp-modal-list">
          <li>Ela some do app e da sua lista de vagas.</li>
          <li>As candidaturas dela deixam de aparecer aqui no portal.</li>
          {!profile?.unlimitedJobs && <li>Ela continua contando nas vagas grátis deste mês.</li>}
          <li>
            <strong>Não dá para desfazer.</strong>
          </li>
        </ul>
      ),
      acknowledge: "Entendi que a exclusão é definitiva.",
      confirmLabel: "Excluir para sempre",
      cancelLabel: "Manter vaga",
      danger: true,
    });
    if (!ok) return;
    setArchiving(true);
    setError(null);
    try {
      await api.archiveJob(id);
      // Recarrega o perfil para o contador (vaga apagada continua contando nas vagas grátis do mês)
      await reload().catch(() => {});
      router.push(HOME);
    } catch (err) {
      setError((err as Error).message);
      setArchiving(false);
    }
  };

  // Alternativa reversível: encerrar para de receber candidaturas, e as candidatas continuam no portal
  const closeInstead = async () => {
    setClosing(true);
    setError(null);
    try {
      await api.updateJob(id, { status: "closed" });
      await reload().catch(() => {});
      router.push(detail);
    } catch (err) {
      setError((err as Error).message);
      setClosing(false);
    }
  };

  return (
    <PortalShell>
      {dialog}
      <div className="rp-stack lg">
        <Link href={detail} className="rp-back">
          <Icon name="arrowLeft" size={18} /> Voltar para a vaga
        </Link>
        <h1>Editar vaga</h1>
        <AccessBlock profile={profile} />
        <ErrorMessage error={error} />
        {allowed && !job && !error && <Loading />}
        {job && (
          <>
            <JobForm
              initial={job}
              submitLabel="Salvar alterações"
              onSubmit={save}
              pro={!!job.proJob}
              upgrade={!profile?.proJobPerks}
            />
            <section className="rp-card rp-stack rp-danger-zone" style={{ maxWidth: 720 }} aria-labelledby="excluir-vaga">
              <h2 id="excluir-vaga">Excluir vaga</h2>
              <p>
                Excluir é <strong>definitivo</strong>: a vaga some do app e da sua lista, as candidaturas dela deixam de
                aparecer aqui e <strong>não dá para desfazer</strong>.
              </p>
              {job.status === "active" ? (
                <div className="rp-notice">
                  <Icon name="clock" size={22} />
                  <span style={{ flex: "1 1 240px" }}>
                    Quer só parar de receber candidaturas? <strong>Encerre a vaga</strong>: as candidatas continuam aqui
                    e você pode reabrir quando quiser.
                  </span>
                  <button type="button" className="rp-btn small" onClick={closeInstead} disabled={closing || archiving}>
                    {closing ? "Encerrando…" : "Encerrar vaga"}
                  </button>
                </div>
              ) : (
                <p className="rp-muted">
                  Esta vaga já está encerrada: não recebe candidaturas, e as candidatas continuam aqui. Não precisa
                  excluir.
                </p>
              )}
              <div>
                <button type="button" className="rp-btn danger" onClick={archive} disabled={archiving || closing}>
                  {archiving ? "Excluindo…" : "Excluir vaga para sempre"}
                </button>
              </div>
            </section>
          </>
        )}
      </div>
    </PortalShell>
  );
}
