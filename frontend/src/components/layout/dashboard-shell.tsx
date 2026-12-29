"use client";

import {
  ChevronDown,
  Activity,
  Shield,
  Globe,
  Camera,
  Clapperboard,
  Archive,
  CalendarDays,
  History,
  Link2,
  Menu,
  Plus,
  Settings,
  Users,
} from "lucide-react";
import Link from "next/link";
import { APPLICATION_NAME, APPLICATION_VERSION } from "@/config/application";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api-client";
import { useSubmit } from "@/hooks/use-submit";
import { Dialog, LogoutButton, TeamMark } from "@/components/ui/dashboard-ui";

type WorkStatus = { id: string; name: string; code?: string | null; color: string | null };
type Profile = {
  name: string;
  avatar: string | null;
  role: "master" | "operator";
  permissions: string[];
  statuses: WorkStatus[];
};
type Area =
  | "monitoring"
  | "security"
  | "site"
  | "site-sports"
  | "site-studio"
  | "team"
  | "closed"
  | "completed"
  | "calendar"
  | "settings"
  | "users"
  | "clients";

export function DashboardShell({
  area,
  statusId,
  statuses,
  createCard,
  showAgendaLink,
  children,
}: {
  area: Area;
  statusId?: string;
  statuses?: WorkStatus[];
  createCard?: () => void;
  showAgendaLink?: () => void;
  children: React.ReactNode;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    let active = true;
    void apiRequest<Profile>(undefined, "/api/perfil")
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function saveProfile(name: FormDataEntryValue | null, avatar: string | null) {
    const saved = await apiRequest<Pick<Profile, "name" | "avatar">>(
      { name, avatar },
      "/api/perfil",
    );
    setProfile((current) => current && { ...current, ...saved });
    setEditing(false);
  }

  const allowed = (module: string) => profile?.permissions.includes(module);
  const statusLinks = statuses ?? profile?.statuses ?? [];
  return (
    <div className="dashboard-shell">
      <header className="dashboard-topbar" aria-label="Conta do dashboard">
        <button
          className="dashboard-profile"
          aria-label="Editar meu perfil"
          disabled={!profile}
          onClick={() => setEditing(true)}
        >
          <Avatar name={profile?.name ?? "Perfil"} avatar={profile?.avatar ?? null} />
          <span>{profile?.name ?? "Perfil"}</span>
        </button>
        <LogoutButton />
      </header>
      <aside className="dashboard-sidebar">
        <div className="dashboard-sidebar-heading">
          <div>
            <TeamMark />
            <small className="dashboard-product-version">
              {APPLICATION_NAME} · v{APPLICATION_VERSION}
            </small>
          </div>
          <button
            className="button outline dashboard-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="dashboard-navigation"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Menu size={18} /> Menu
          </button>
        </div>
        <nav
          className={menuOpen ? "dashboard-nav open" : "dashboard-nav"}
          id="dashboard-navigation"
          aria-label="Menu do dashboard"
        >
          {allowed("agenda") && (
            <NavGroup
              id="team"
              label="Gestão da equipe"
              active={["team", "closed", "completed"].includes(area)}
            >
              <Link href="/" aria-current={area === "team" ? "page" : undefined}>
                <Users size={17} /> Cards da equipe
              </Link>
              {createCard ? (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    createCard();
                  }}
                >
                  <Plus size={17} /> Novo card
                </button>
              ) : (
                <Link href="/?novo=1">
                  <Plus size={17} /> Novo card
                </Link>
              )}
              <Link href="/?encerrados=1" aria-current={area === "closed" ? "page" : undefined}>
                <Archive size={17} /> Eventos encerrados
              </Link>
              <Link href="/?concluidos=1" aria-current={area === "completed" ? "page" : undefined}>
                <History size={17} /> Eventos concluídos
              </Link>
              {showAgendaLink ? (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    showAgendaLink();
                  }}
                >
                  <Link2 size={17} /> Link da agenda
                </button>
              ) : (
                <Link href="/?link=1">
                  <Link2 size={17} /> Link da agenda
                </Link>
              )}
            </NavGroup>
          )}
          {allowed("site") && (
            <NavGroup id="site" label="Gestor do site" active={area.startsWith("site")}>
              <Link href="/site" aria-current={area === "site" ? "page" : undefined}>
                <Globe size={17} /> Prévias do site
              </Link>
              <Link href="/site/esporte" aria-current={area === "site-sports" ? "page" : undefined}>
                <Camera size={17} /> Gestão do Esporte
              </Link>
              <Link href="/site/studio" aria-current={area === "site-studio" ? "page" : undefined}>
                <Clapperboard size={17} /> Gestão do Studio
              </Link>
            </NavGroup>
          )}
          {(allowed("agenda") || allowed("clients") || allowed("admin")) && (
            <NavGroup
              id="work"
              label="Gestão de trabalho"
              active={[
                "calendar",
                "settings",
                "clients",
                "security",
                "users",
                "monitoring",
              ].includes(area)}
            >
              {allowed("agenda") && (
                <>
                  <Link
                    href="/calendario"
                    aria-current={area === "calendar" && !statusId ? "page" : undefined}
                  >
                    <CalendarDays size={17} /> Calendário
                  </Link>
                  <details open={Boolean(statusId)}>
                    <summary>Eventos por status</summary>
                    {statusLinks.map((status) => (
                      <Link
                        key={status.id}
                        href={
                          status.code === "completed"
                            ? "/?concluidos=1"
                            : `/calendario?status=${status.id}`
                        }
                        aria-current={
                          (
                            status.code === "completed"
                              ? area === "completed"
                              : area === "calendar" && statusId === status.id
                          )
                            ? "page"
                            : undefined
                        }
                      >
                        <span className="dashboard-status-dot" data-color={status.color} />
                        {status.name}
                      </Link>
                    ))}
                  </details>
                </>
              )}
              {allowed("clients") && (
                <Link href="/clientes" aria-current={area === "clients" ? "page" : undefined}>
                  <Users size={17} /> Clientes
                </Link>
              )}
              {allowed("agenda") && (
                <Link
                  href="/calendario?configuracoes=1"
                  aria-current={area === "settings" ? "page" : undefined}
                >
                  <Settings size={17} /> Configurações
                </Link>
              )}
              {allowed("admin") && (
                <Link href="/seguranca" aria-current={area === "security" ? "page" : undefined}>
                  <Shield size={17} /> Segurança
                </Link>
              )}
              {allowed("admin") && (
                <Link href="/usuarios" aria-current={area === "users" ? "page" : undefined}>
                  <Users size={17} /> Usuários
                </Link>
              )}
              {allowed("admin") && (
                <Link
                  href="/monitoramento-servidor"
                  aria-current={area === "monitoring" ? "page" : undefined}
                >
                  <Activity size={17} />
                  Monitoramento do servidor
                </Link>
              )}
            </NavGroup>
          )}
        </nav>
      </aside>
      <div className="dashboard-body">{children}</div>
      {editing && profile && (
        <Dialog close={() => setEditing(false)}>
          <ProfileForm profile={profile} save={saveProfile} />
        </Dialog>
      )}
    </div>
  );
}

function NavGroup({
  id,
  label,
  active,
  children,
}: {
  id: string;
  label: string;
  active: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`alpha-sidebar-${id}`);
      setOpen(active || saved !== "closed");
    } catch {}
  }, [id, active]);
  function toggle() {
    setOpen((value) => {
      try {
        localStorage.setItem(`alpha-sidebar-${id}`, value ? "closed" : "open");
      } catch {}
      return !value;
    });
  }
  return (
    <section className="dashboard-nav-group">
      <h2>
        <button
          type="button"
          className="dashboard-group-toggle"
          aria-expanded={open}
          aria-controls={`dashboard-group-${id}`}
          onClick={toggle}
        >
          <span>{label}</span>
          <ChevronDown size={15} className={open ? "expanded" : ""} aria-hidden="true" />
        </button>
      </h2>
      <div id={`dashboard-group-${id}`} className="dashboard-group-links" hidden={!open}>
        {children}
      </div>
    </section>
  );
}

function Avatar({ name, avatar }: { name: string; avatar: string | null }) {
  const initials = name
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return (
    <span className="dashboard-avatar" aria-hidden="true">
      {avatar ? <img alt="" src={avatar} /> : initials}
    </span>
  );
}

function ProfileForm({
  profile,
  save,
}: {
  profile: Profile;
  save: (name: FormDataEntryValue | null, avatar: string | null) => Promise<void>;
}) {
  const [avatar, setAvatar] = useState(profile.avatar);
  const [imageError, setImageError] = useState("");
  const [loadingImage, setLoadingImage] = useState(false);
  const { busy, error, submit } = useSubmit();

  async function loadImage(file: File | undefined) {
    if (!file) return;
    setLoadingImage(true);
    setImageError("");
    try {
      if (file.size > 10_000_000) throw new Error("Arquivo grande");
      const source = await createImageBitmap(file);
      try {
        const size = Math.min(source.width, source.height);
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 128;
        const context = canvas.getContext("2d");
        if (!context || !size) throw new Error("Imagem indisponível");
        context.drawImage(
          source,
          (source.width - size) / 2,
          (source.height - size) / 2,
          size,
          size,
          0,
          0,
          128,
          128,
        );
        const jpeg = canvas.toDataURL("image/jpeg", 0.8);
        if (!jpeg.startsWith("data:image/jpeg;base64,")) throw new Error("Formato indisponível");
        setAvatar(jpeg);
      } finally {
        source.close();
      }
    } catch {
      setImageError("Escolha uma foto válida de até 10 MB.");
    } finally {
      setLoadingImage(false);
    }
  }

  return (
    <form
      method="post"
      onSubmit={(event) => void submit(event, (fields) => save(fields.get("name"), avatar))}
    >
      <h2 id="dialog-title">Meu perfil</h2>
      <div className="form-fields">
        <label>
          Nome de exibição
          <input name="name" defaultValue={profile.name} required minLength={2} maxLength={80} />
        </label>
        <label>
          Foto de perfil
          <input
            type="file"
            accept="image/*"
            disabled={loadingImage || busy}
            onChange={(event) => void loadImage(event.currentTarget.files?.[0])}
          />
        </label>
        {avatar && (
          <div className="profile-preview">
            <Avatar name={profile.name} avatar={avatar} />
            <button className="button outline" type="button" onClick={() => setAvatar(null)}>
              Remover foto
            </button>
          </div>
        )}
      </div>
      {(error || imageError) && (
        <p className="form-error" role="alert">
          {error || imageError}
        </p>
      )}
      <div className="dialog-actions">
        <button className="button primary" disabled={busy || loadingImage}>
          Salvar perfil
        </button>
      </div>
    </form>
  );
}
