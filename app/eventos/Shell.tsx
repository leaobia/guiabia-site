"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import Icon from "../recrutadora/icons";
import { EVENTS, FORGOT, LOGIN, MY_EVENTS, safeNext, SIGNUP, useAccount, withNext } from "./AccountProvider";

/** Barra do topo dos eventos: vitrine, Meus eventos e entrar/sair. */
export default function Shell({ children }: { children: ReactNode }) {
  const { status, logout } = useAccount("public");
  const pathname = usePathname();
  const current = (href: string) => (pathname === href ? "page" : undefined);
  const authPage = pathname.startsWith(LOGIN) || pathname.startsWith(SIGNUP) || pathname.startsWith(FORGOT);

  return (
    <>
      <header className="rp-top">
        <div className="wrap">
          <Link href={EVENTS} className="rp-brand">
            <img src="/logo.svg" alt="" width={38} height={38} />
            <span>
              GuiaBia
              <small>Eventos</small>
            </span>
          </Link>
          <nav className="rp-nav" aria-label="Eventos">
            <Link href={EVENTS} aria-current={current(EVENTS)}>
              <Icon name="calendar" /> <span className="label">Eventos</span>
            </Link>
            <Link href={MY_EVENTS} aria-current={current(MY_EVENTS)}>
              <Icon name="badge" /> <span className="label">Meus eventos</span>
            </Link>
            {status === "ready" ? (
              <button type="button" onClick={logout}>
                <Icon name="logout" /> <span className="label">Sair</span>
              </button>
            ) : (
              !authPage && (
                <Link href={withNext(LOGIN, pathname)}>
                  <Icon name="arrowRight" /> <span className="label">Entrar</span>
                </Link>
              )
            )}
          </nav>
        </div>
      </header>
      <main className="rp-main">{children}</main>
    </>
  );
}

/** Cartão das telas de entrar, cadastro e confirmar e-mail. */
export function AuthBox({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="ev-auth rp-card rp-stack">
      <h1>{title}</h1>
      {intro && <p className="rp-muted">{intro}</p>}
      {children}
    </div>
  );
}

type NextLinkProps = { to: string; children: ReactNode; className?: string };

function NextLinkInner({ to, children, className }: NextLinkProps) {
  const next = safeNext(useSearchParams().get("next"));
  return (
    <Link href={withNext(to, next)} className={className}>
      {children}
    </Link>
  );
}

/** Link entre entrar, cadastro e esqueci a senha que mantém a página para onde voltar (?next=). */
export const NextLink = ({ to, children, className }: NextLinkProps) => (
  <Suspense
    fallback={
      <Link href={to} className={className}>
        {children}
      </Link>
    }
  >
    <NextLinkInner to={to} className={className}>
      {children}
    </NextLinkInner>
  </Suspense>
);
