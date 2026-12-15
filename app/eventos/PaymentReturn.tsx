"use client";

// Volta do cartão: o Mercado Pago devolve a compradora para /eventos?registration={id} (endereço fixo no back).
// Aqui a inscrição é lida e a pessoa segue para a página do pagamento daquele evento, que consulta o status até confirmar.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { errorText, eventsApi } from "@/lib/eventos/api";
import { Loading } from "../recrutadora/ui";
import { LOGIN, MY_EVENTS, useAccount, withNext } from "./AccountProvider";

export default function PaymentReturn({ registrationId, mpStatus }: { registrationId: string; mpStatus: string | null }) {
  const { status } = useAccount("public");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "anon") {
      router.replace(withNext(LOGIN, window.location.pathname + window.location.search));
      return;
    }
    if (status !== "ready") return;
    eventsApi
      .registration(registrationId)
      .then((r) => {
        const q = new URLSearchParams({ registration: r.id });
        if (mpStatus) q.set("mp", mpStatus);
        router.replace(`/eventos/${encodeURIComponent(r.eventId)}/pagamento?${q}`);
        // (a página do pagamento lê ?registration= e ?mp= pelo useSearchParams)
      })
      .catch((err) => setError(errorText(err)));
  }, [status, registrationId, mpStatus, router]);

  if (!error) return <Loading />;
  return (
    <div className="rp-card rp-empty">
      <Avatar size={90} state="thinking" dot={false} />
      <h2>Não foi possível conferir o pagamento</h2>
      <p className="rp-muted">{error}</p>
      <p className="rp-muted">Se o pagamento foi aprovado, a confirmação chega por e-mail e aparece em Meus eventos.</p>
      <Link className="rp-btn" href={MY_EVENTS}>
        Ver Meus eventos
      </Link>
    </div>
  );
}
