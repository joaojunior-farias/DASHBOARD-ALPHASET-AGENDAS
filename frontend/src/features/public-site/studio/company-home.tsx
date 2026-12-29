import Link from "next/link";
import { ArrowUpRight, Camera, Clapperboard } from "lucide-react";
import type { SiteSettings } from "@/features/public-site/shared/company-model";
import { homePresentation } from "@/features/public-site/shared/company-model";
import "@/features/public-site/studio/styles/company.css";
import "@/features/public-site/studio/styles/company-home.css";

export function CompanyHome({ settings }: { settings: SiteSettings }) {
  const presentation = homePresentation(settings);
  let letterIndex = 0;

  return (
    <div className="company-site company-entry">
      <a className="company-skip" href="#escolha">
        Pular para a escolha de área
      </a>
      <header className="company-entry-header">
        <Link href="/" aria-label="Alpha Set, início">
          <img src="/alpha-set.png" alt="Alpha Set" width="150" height="60" />
        </Link>
        <span className="company-entry-signature">Fotografia & filmes</span>
      </header>

      <main className="company-entry-main" id="escolha">
        <div className="company-entry-orbits" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="company-entry-content">
          <div className="company-entry-intro">
            <span className="company-eyebrow">
              <span />
              Bem-vindo à Alpha Set
            </span>
            <h1 aria-label={presentation.headline}>
              <span aria-hidden="true">
                {presentation.headline.split(/(\s+)/u).map((word, wordIndex) =>
                  /^\s+$/u.test(word) ? (
                    word
                  ) : (
                    <span className="company-entry-word" key={wordIndex}>
                      {Array.from(word).map((letter, index) => (
                        <span
                          className="company-entry-letter"
                          key={index}
                          style={{
                            animationDelay: `${0.12 + Math.min(letterIndex++, 28) * 0.022}s`,
                          }}
                        >
                          {letter}
                        </span>
                      ))}
                    </span>
                  ),
                )}
              </span>
            </h1>
            <p>{presentation.introduction}</p>
          </div>

          <nav className="company-entry-choices" aria-labelledby="company-entry-question">
            <h2 id="company-entry-question">Por onde você quer começar?</h2>
            <div className="company-entry-grid">
              <div className="company-entry-motion">
                <Link
                  href="/esporte"
                  className="company-entry-card company-entry-sports"
                  aria-labelledby="company-entry-sports-title"
                >
                  <div className="company-entry-card-top">
                    <Camera size={22} strokeWidth={1.5} aria-hidden="true" />
                  </div>
                  <h3 id="company-entry-sports-title">
                    Alpha Set <strong>Esporte</strong>
                  </h3>
                  <p>
                    Das largadas às conquistas. Fotografia e filmes esportivos para quem vive o
                    movimento.
                  </p>
                  <span className="company-entry-card-action">
                    Encontre suas fotos e conheça nosso trabalho{" "}
                    <ArrowUpRight size={23} aria-hidden="true" />
                  </span>
                </Link>
              </div>
              <div className="company-entry-motion">
                <Link
                  href="/studio"
                  className="company-entry-card company-entry-studio"
                  aria-labelledby="company-entry-studio-title"
                >
                  <div className="company-entry-card-top">
                    <Clapperboard size={22} strokeWidth={1.5} aria-hidden="true" />
                  </div>
                  <h3 id="company-entry-studio-title">
                    Alpha Set <strong>Studio</strong>
                  </h3>
                  <p>
                    Filmes institucionais, conteúdo para marcas, 15 anos, casamentos e momentos que
                    merecem ficar.
                  </p>
                  <span className="company-entry-card-action">
                    Conheça o Studio <ArrowUpRight size={23} aria-hidden="true" />
                  </span>
                </Link>
              </div>
            </div>
          </nav>
        </div>
      </main>

      <footer className="company-entry-footer">
        <span>Barcarena e região, Pará.</span>
        <small>© {new Date().getFullYear()} Alpha Set.</small>
      </footer>
    </div>
  );
}
