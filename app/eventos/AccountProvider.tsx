"use client";

// Sessão de quem compra eventos. É a mesma conta (e a mesma sessão salva) do app e do Portal da
// Recrutadora, mas sem o fluxo de recrutadora (ativar perfil, assinatura).

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, clearSession, readSession, saveSession, setSessionExpiredHandler, type User } from "@/lib/recrutadora/api";

type Status = "loading" | "anon" | "ready";

type Account = {
  status: Status;
  user: User | null;
  /** true logo após o cadastro: o back já enviou o código de verificação. */
  justRegistered: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
};

const AccountContext = createContext<Account | null>(null);

export const EVENTS = "/eventos";
export const MY_EVENTS = "/eventos/meus";
export const LOGIN = "/eventos/entrar";
export const SIGNUP = "/eventos/cadastro";
export const FORGOT = "/eventos/esqueci-a-senha";
export const VERIFY = "/eventos/verificar-email";
type Choice = { offerId?: string | null; sessionId?: string | null; paymentMethod?: "pix" | "card" | null };

/**
 * Página do pagamento. Programa: leva o tipo de inscrição (?oferta=) e, no avulso, o encontro (?encontro=).
 * Cartão: ?forma=cartao (sem nada, é Pix, como sempre).
 */
export const paymentPath = (eventId: string, choice?: Choice) => {
  const base = `/eventos/${encodeURIComponent(eventId)}/pagamento`;
  const q = new URLSearchParams();
  if (choice?.offerId) q.set("oferta", choice.offerId);
  if (choice?.offerId && choice.sessionId) q.set("encontro", choice.sessionId);
  if (choice?.paymentMethod === "card") q.set("forma", "cartao");
  const query = q.toString();
  return query ? `${base}?${query}` : base;
};

/**
 * Escolha lida da busca da página do pagamento (use o useSearchParams do Next: numa navegação interna o
 * window.location ainda tem o endereço anterior quando a página nova começa). Na volta do cartão também vem
 * a inscrição (?registration=) e o resultado que o Mercado Pago informou (?mp=approved|rejected|null...).
 */
export function choiceFromParams(q: { get(name: string): string | null }) {
  return {
    offerId: q.get("oferta") ?? undefined,
    sessionId: q.get("encontro") ?? undefined,
    paymentMethod: q.get("forma") === "cartao" ? ("card" as const) : undefined,
    registrationId: q.get("registration") ?? undefined,
    mpStatus: q.get("mp") ?? undefined,
  };
}

/** Página atual com a busca (?oferta=...), para voltar a ela depois de entrar. */
const here = (pathname: string) => (typeof window === "undefined" ? pathname : pathname + window.location.search);

/** Link com a página para onde voltar depois (só páginas de eventos). */
export const withNext = (path: string, next: string) => `${path}?next=${encodeURIComponent(next)}`;

/** Só aceita voltar para páginas de /eventos (evita mandar a pessoa para outro site). */
export const safeNext = (next: string | null | undefined, fallback = MY_EVENTS) =>
  next && /^\/eventos(\/|\?|$)/.test(next) ? next : fallback;

/** Página para onde voltar, lida da URL (?next=). Use em eventos e efeitos (no navegador). */
export function nextFromUrl(fallback = MY_EVENTS) {
  if (typeof window === "undefined") return fallback;
  return safeNext(new URLSearchParams(window.location.search).get("next"), fallback);
}

export default function AccountProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [justRegistered, setJustRegistered] = useState(false);

  const toAnon = useCallback(() => {
    setUser(null);
    setStatus("anon");
  }, []);

  const reload = useCallback(async () => {
    setUser(await api.me());
    setStatus("ready");
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      toAnon();
      router.replace(withNext(LOGIN, window.location.pathname + window.location.search));
    });
    // Sem sessão salva, ou sessão inválida (já caiu no handler acima), ou sem internet: deslogada
    // (as páginas públicas seguem funcionando)
    (readSession() ? reload() : Promise.reject(new Error("sem sessão"))).catch(() => setStatus("anon"));
  }, [reload, router, toAnon]);

  const value = useMemo<Account>(
    () => ({
      status,
      user,
      justRegistered,
      reload,
      login: async (email, password) => {
        saveSession(await api.login(email, password));
        setJustRegistered(false);
        await reload();
      },
      register: async (fullName, email, password) => {
        saveSession(await api.register(fullName, email, password));
        setJustRegistered(true);
        await reload();
      },
      logout: async () => {
        const s = readSession();
        clearSession();
        toAnon();
        router.replace(EVENTS);
        if (s) await api.logout(s.refreshToken).catch(() => {});
      },
    }),
    [status, user, justRegistered, reload, router, toAnon]
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

/**
 * Lê a conta e redireciona conforme a tela:
 * - "public": não redireciona (vitrine e detalhe).
 * - "guest": entrar/cadastro; quem já entrou volta para a página do ?next=.
 * - "user": precisa estar logada (pagamento, meus eventos, verificar e-mail).
 * `ready` diz se a tela já pode ser exibida.
 */
export function useAccount(guard: "public" | "guest" | "user") {
  const account = useContext(AccountContext);
  if (!account) throw new Error("useAccount fora do AccountProvider");
  const router = useRouter();
  const pathname = usePathname();
  const { status } = account;

  const goLogin = status === "anon" && guard === "user";
  const goBack = status === "ready" && guard === "guest";

  useEffect(() => {
    if (goLogin) router.replace(withNext(LOGIN, here(pathname)));
    // Quem entra sem e-mail confirmado passa pela confirmação antes (a compra exige)
    else if (goBack) router.replace(account.user?.emailVerified === false ? withNext(VERIFY, nextFromUrl()) : nextFromUrl());
  }, [goLogin, goBack, pathname, router, account.user]);

  const ready = guard === "public" ? status !== "loading" : guard === "guest" ? status === "anon" : status === "ready";
  return { ...account, ready };
}
