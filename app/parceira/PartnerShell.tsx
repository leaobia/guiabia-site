"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api, clearSession, readSession, setSessionExpiredHandler } from "@/lib/recrutadora/api";
import { PARTNER_LOGIN } from "@/lib/parceira/api";
import Icon from "../recrutadora/icons";

/** Barra do topo da Área da Parceira: marca e, com login, o botão de sair (o aparelho da recepção é compartilhado). */
export default function PartnerShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    // Sessão vencida em qualquer chamada: volta para entrar (e depois para /parceira)
    setSessionExpiredHandler(() => router.replace(PARTNER_LOGIN));
  }, [router]);

  useEffect(() => {
    setSignedIn(!!readSession());
  }, [pathname]);

  const logout = async () => {
    const s = readSession();
    clearSession();
    setSignedIn(false);
    router.replace(PARTNER_LOGIN);
    if (s) await api.logout(s.refreshToken).catch(() => {});
  };

  return (
    <>
      <header className="rp-top">
        <div className="wrap">
          <span className="rp-brand">
            <img src="/logo.svg" alt="" width={38} height={38} />
            <span>
              GuiaBia
              <small>Clube de Benefícios</small>
            </span>
          </span>
          {signedIn && pathname !== PARTNER_LOGIN && (
            <nav className="rp-nav" aria-label="Conta">
              <button type="button" onClick={logout}>
                <Icon name="logout" /> <span className="label">Sair</span>
              </button>
            </nav>
          )}
        </div>
      </header>
      <main className="rp-main pc-main">{children}</main>
    </>
  );
}
