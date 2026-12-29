import Link from "next/link";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import type { SiteSettings } from "@/features/public-site/shared/company-model";
import "@/features/public-site/studio/styles/company.css";
import "@/features/public-site/studio/styles/company-home.css";
import "@/features/public-site/studio/styles/company-construction.css";

export function CompanyConstruction({
  settings,
  section,
}: {
  settings: SiteSettings;
  section: "sports" | "studio";
}) {
  const sports = section === "sports";
  const whatsapp = new URL(
    `https://wa.me/${(sports ? settings.sportsWhatsapp : settings.studioWhatsapp) || settings.whatsapp}`,
  );
  whatsapp.searchParams.set(
    "text",
    sports
      ? "Olá! Vim pelo site e gostaria de falar com a Alpha Set Esporte."
      : "Olá! Vim pelo site e gostaria de falar com a Alpha Set Studio.",
  );

  return (
    <div className="company-site company-entry company-holding">
      <a className="company-skip" href="#conteudo">
        Pular para o conteúdo
      </a>
      <header className="company-entry-header">
        <Link href="/" aria-label="Alpha Set, início">
          <img src="/alpha-set.png" alt="Alpha Set" width="150" height="60" />
        </Link>
        <span className="company-entry-signature">Fotografia & filmes</span>
      </header>
      <main className="company-holding-main" id="conteudo">
        <div className="company-entry-orbits" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="company-holding-content">
          <div className="company-holding-intro">
            <span className="company-eyebrow">
              <span />
              {sports ? "Alpha Set Esporte" : "Alpha Set Studio"}
            </span>
            <h1>{sports ? settings.sportsTitle : settings.studioTitle}</h1>
          </div>
          <section className="company-holding-message" aria-labelledby="construction-title">
            <div className="company-holding-status">
              <span className="company-holding-spinner" aria-hidden="true" />
              Em construção
            </div>
            <h2 id="construction-title">
              Um novo site
              <br />
              vem por aí.
            </h2>
            <p>Estamos preparando uma nova experiência para você.</p>
            <p>Enquanto isso, fale com a gente pelo WhatsApp.</p>
            <a
              className="company-holding-whatsapp"
              href={whatsapp.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={21} aria-hidden="true" />
              Fale conosco pelo WhatsApp
              <ArrowUpRight size={19} aria-hidden="true" />
            </a>
          </section>
        </div>
      </main>
      <footer className="company-entry-footer">
        <span>Barcarena e região, Pará.</span>
        <small>© {new Date().getFullYear()} Alpha Set.</small>
      </footer>
    </div>
  );
}
