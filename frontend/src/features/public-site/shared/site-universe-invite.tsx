import Link from "next/link";
import { ArrowUpRight, Clapperboard, Flag } from "lucide-react";
import styles from "@/features/public-site/shared/site-universe-invite.module.css";

export function SiteUniverseInvite({
  to,
  preview = false,
}: {
  to: "studio" | "sports";
  preview?: boolean;
}) {
  const studio = to === "studio";
  const path = studio ? "studio" : "esporte";
  const label = studio ? "Conheça a Alpha Set Studio" : "Conheça a Alpha Set Esporte";
  const Icon = studio ? Clapperboard : Flag;
  return (
    <aside className={styles.section} aria-labelledby={`universe-invite-${to}`}>
      <Link
        href={preview ? `/site/previa/${path}` : `/${path}`}
        className={styles.card}
        aria-label={label}
        data-reveal
      >
        <span className={styles.symbol} aria-hidden="true">
          <Icon size={32} strokeWidth={1.4} />
        </span>
        <div className={styles.copy}>
          <span className={styles.eyebrow}>A MESMA ALPHA SET. OUTRO OLHAR.</span>
          <h2 id={`universe-invite-${to}`}>
            {studio ? (
              <>
                Além da linha de chegada,
                <br />
                <em>outras histórias.</em>
              </>
            ) : (
              <>
                Toda conquista tem uma história.
                <br />
                <em>A próxima começa na largada.</em>
              </>
            )}
          </h2>
          <p>
            {studio
              ? "Casamentos, 15 anos e ensaios. Descubra o nosso olhar sobre os encontros e as celebrações que fazem parte da sua vida."
              : "Corridas, pedais e desafios. Descubra o nosso olhar sobre a energia, a superação e a emoção de quem vive o esporte."}
          </p>
        </div>
        <span className={styles.action}>
          {studio ? "Conheça o Studio" : "Conheça o Esporte"}
          <ArrowUpRight size={21} aria-hidden="true" />
        </span>
      </Link>
    </aside>
  );
}
