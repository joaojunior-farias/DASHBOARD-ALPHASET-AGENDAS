import type { Metadata } from "next";
import { headers } from "next/headers";
import { requestSite } from "@/server/config";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const site = requestSite(await headers());
  const publicSite = site?.kind === "site";
  return {
    title: publicSite ? "Alpha Set | Fotografia e Filmes" : "Alpha Set | Agenda de eventos",
    description: publicSite ? "Fotografia e filmes em Barcarena e região. Conheça a Alpha Set, encontre suas fotos esportivas e explore nosso portfólio de Studio e Eventos." : "Agenda de eventos e disponibilidade da equipe de fotografia da Alpha Set.",
    robots: { index: publicSite, follow: publicSite },
    icons: { icon: "/alpha-set.png" },
    ...(publicSite ? { metadataBase: site.origin, openGraph: { title: "Alpha Set | Fotografia e Filmes", locale: "pt_BR", type: "website", images: ["/alpha-set.png"] } } : {}),
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
