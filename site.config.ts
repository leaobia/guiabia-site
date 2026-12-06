const instagramHandle = "guia_bia";

/** Endereço do site em produção (sem barra no fim). Na Vercel, defina NEXT_PUBLIC_SITE_URL só se o domínio mudar. */
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://app.guiabia.com.br").replace(/\/+$/, "");

export const siteConfig = {
  siteUrl,
  /** Imagem padrão da prévia de links (WhatsApp, redes), gerada em app/og-default-bia.png. */
  defaultOgImage: `${siteUrl}/og-default-bia.png`,
  instagramHandle,
  instagramUrl: `https://www.instagram.com/${instagramHandle}/`,
  playStoreUrl: "https://play.google.com/store/apps/details?id=br.com.guiabia.app",
  apkUrl: "",      
  privacyUrl: "/privacidade",   
  termsUrl: "/termo",     
  contactEmail: "bia.comunidade.feminina@gmail.com",
  // Página /apoie (só no site; não linkar no app nem nas páginas que o app abre)
  supportUrl: "/apoie",
  pix: {
    key: "bia.comunidade.feminina@gmail.com",
    name: "Bianca Pereira Leao", // titular da conta (aparece no QR Code)
    city: "Barueri",
  },
};
