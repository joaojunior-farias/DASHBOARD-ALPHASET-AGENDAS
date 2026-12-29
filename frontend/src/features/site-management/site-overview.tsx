import Link from "next/link";
import { ArrowUpRight, Camera, Clapperboard, ExternalLink } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import "@/features/site-management/site-manager.css";

export function SiteOverview({ siteUrl }: { siteUrl: string }) {
  return (
    <DashboardShell area="site">
      <main className="main site-manager">
        <header className="site-manager-heading">
          <div>
            <span className="eyebrow">Gestor do site</span>
            <h1>Prévias do site</h1>
            <p>Acompanhe as páginas em desenvolvimento antes de publicar no site oficial.</p>
          </div>
          <a className="button outline" href={siteUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={16} /> Site oficial
          </a>
        </header>
        <div className="site-overview-grid">
          <Link
            className="site-overview-card"
            href="/site/previa/esporte"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Camera size={32} strokeWidth={1.5} />
            <h2>Prévia do Esporte</h2>
            <p>Confira os eventos, trabalhos, Instagram e contato da Alpha Set Esporte.</p>
            <span>
              Abrir prévia <ArrowUpRight size={23} />
            </span>
          </Link>
          <Link
            className="site-overview-card site-overview-studio"
            href="/site/previa/studio"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Clapperboard size={32} strokeWidth={1.5} />
            <h2>Prévia do Studio</h2>
            <p>Confira a apresentação, portfólio e eventos da Alpha Set Studio.</p>
            <span>
              Abrir prévia <ArrowUpRight size={23} />
            </span>
          </Link>
        </div>
      </main>
    </DashboardShell>
  );
}
