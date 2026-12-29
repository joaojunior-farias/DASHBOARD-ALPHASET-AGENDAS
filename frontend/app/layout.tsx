import type { Metadata } from "next";
import { headers } from "next/headers";
import { requestSite } from "@/server/config";
import "@/styles/globals.css";
import { APPLICATION_NAME, isTestEnvironment } from "@/config/application";

export async function generateMetadata(): Promise<Metadata> {
  const site = requestSite(await headers());
  const publicSite = site?.kind === "site";
  return {
    title: publicSite ? "Alpha Set | Fotografia e Filmes" : APPLICATION_NAME,
    description: publicSite
      ? "Fotografia e filmes em Barcarena e região. Conheça a Alpha Set, encontre suas fotos esportivas e explore nosso portfólio de Studio e Eventos."
      : "Sistema de gestão da ALPHA SET: equipe, calendário, clientes e site.",
    robots: {
      index: publicSite && !isTestEnvironment(),
      follow: publicSite && !isTestEnvironment(),
    },
    icons: {
      icon: [
        { url: "/favicon-alpha-16.png", type: "image/png", sizes: "16x16" },
        { url: "/favicon-alpha-32.png", type: "image/png", sizes: "32x32" },
        { url: "/favicon-alpha-48.png", type: "image/png", sizes: "48x48" },
        { url: "/favicon-alpha.svg", type: "image/svg+xml", sizes: "any" },
      ],
      shortcut: "/favicon-alpha.ico",
      apple: { url: "/apple-touch-icon-alpha.png", sizes: "180x180", type: "image/png" },
    },
    ...(publicSite
      ? {
          metadataBase: site.origin,
          openGraph: {
            title: "Alpha Set | Fotografia e Filmes",
            locale: "pt_BR",
            type: "website",
            images: ["/alpha-set.png"],
          },
        }
      : {}),
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        {children}
        {isTestEnvironment() && (
          <aside className="test-environment-badge" aria-label="Ambiente de testes">
            {process.env.APP_ENV === "development" ? "Desenvolvimento" : "Homologação"} · ambiente
            de testes
          </aside>
        )}
      </body>
    </html>
  );
}
