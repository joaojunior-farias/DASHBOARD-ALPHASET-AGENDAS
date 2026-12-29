"use client";

import { Check, Link2, Shield, Eye, KeyRound, Trash2, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { CreateUserForm } from "@/features/agenda/agenda";
import { apiRequest, RequestError } from "@/lib/api-client";
import { useSubmit } from "@/hooks/use-submit";
import { Dialog } from "@/components/ui/dashboard-ui";
import { DashboardShell } from "@/components/layout/dashboard-shell";

type Operator = { id: string; name: string; mustChangePassword: boolean; permissions?: string[] };
type Photographer = Operator & { email: string; onlySelectedEvents: boolean };
type Accounts = { users: Operator[]; photographers: Photographer[]; resetAvailable: boolean };
type AccountAction = "reset" | "remove" | "visibility" | "permissions";
type Panel =
  | { kind: "invite" }
  | { kind: "create" }
  | {
      kind: "operator" | "photographer";
      action: AccountAction;
      account: Operator & { onlySelectedEvents?: boolean };
    };

export function UsersManager() {
  const [accounts, setAccounts] = useState<Accounts | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    void apiRequest<Accounts>(undefined, "/api/usuarios")
      .then((data) => {
        if (active) {
          setAccounts(data);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof RequestError && cause.status === 401)
          window.location.assign("/entrar");
        else
          setError(
            cause instanceof RequestError ? cause.message : "Não foi possível carregar as contas.",
          );
      });
    return () => {
      active = false;
    };
  }, [reload]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function resetPassword(target: Exclude<Panel, { kind: "create" } | { kind: "invite" }>) {
    await apiRequest(
      { action: "reset", kind: target.kind, id: target.account.id },
      "/api/usuarios",
    );
    setReload((value) => value + 1);
    setPanel(null);
    setNotice("Senha redefinida. A troca será exigida no próximo acesso.");
  }

  async function removeUser(target: Exclude<Panel, { kind: "create" } | { kind: "invite" }>) {
    await apiRequest(
      { action: "remove", kind: target.kind, id: target.account.id },
      "/api/usuarios",
    );
    setPanel(null);
    setReload((value) => value + 1);
    setNotice("Usuário excluído. O acesso foi encerrado.");
  }

  async function saveVisibility(
    target: Exclude<Panel, { kind: "create" } | { kind: "invite" }>,
    onlySelectedEvents: boolean,
  ) {
    await apiRequest(
      { action: "visibility", id: target.account.id, onlySelectedEvents },
      "/api/usuarios",
    );
    setPanel(null);
    setReload((value) => value + 1);
    setNotice("Visibilidade dos eventos atualizada.");
  }

  return (
    <DashboardShell area="users">
      <main className="main users-page">
        <div className="users-heading">
          <h1>Usuários</h1>
          <button className="button outline" onClick={() => setPanel({ kind: "invite" })}>
            <Link2 size={17} /> Convidar fotógrafo
          </button>
          <button className="button primary" onClick={() => setPanel({ kind: "create" })}>
            <UserPlus size={17} /> Criar usuário
          </button>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}{" "}
            <button className="text-button" onClick={() => setReload((value) => value + 1)}>
              Tentar novamente
            </button>
          </p>
        )}
        {!accounts && !error && (
          <p className="dialog-subtitle" role="status">
            Carregando contas…
          </p>
        )}
        {accounts && (
          <>
            {!accounts.resetAvailable && (
              <p className="dialog-subtitle">
                Para habilitar o reset, configure <code>USER_RESET_PASSWORD</code> no backend com 12
                a 256 caracteres.
              </p>
            )}
            <AccountList
              title="Usuários do dashboard"
              entries={accounts.users}
              resetAvailable={accounts.resetAvailable}
              select={(account, action) => setPanel({ kind: "operator", action, account })}
            />
            <AccountList
              title="Fotógrafos cadastrados"
              entries={accounts.photographers}
              resetAvailable={accounts.resetAvailable}
              select={(account, action) => setPanel({ kind: "photographer", action, account })}
            />
          </>
        )}
      </main>
      {panel && (
        <Dialog close={() => setPanel(null)}>
          {panel.kind === "invite" ? (
            <InvitePhotographer />
          ) : panel.kind === "create" ? (
            <CreateUserForm
              save={async (username, password, fullAdmin) => {
                await apiRequest({ username, password, fullAdmin }, "/api/usuarios");
                setReload((value) => value + 1);
                setPanel(null);
                setNotice("Usuário cadastrado.");
              }}
            />
          ) : panel.action === "permissions" ? (
            <PermissionsForm
              account={panel.account}
              save={async (permissions) => {
                await apiRequest(
                  { action: "permissions", id: panel.account.id, permissions },
                  "/api/usuarios",
                );
                setPanel(null);
                setReload((value) => value + 1);
                setNotice("Permissões atualizadas.");
              }}
            />
          ) : panel.action === "remove" ? (
            <RemoveUserForm name={panel.account.name} remove={() => removeUser(panel)} />
          ) : panel.action === "visibility" ? (
            <VisibilityForm
              name={panel.account.name}
              initial={Boolean(panel.account.onlySelectedEvents)}
              save={(value) => saveVisibility(panel, value)}
            />
          ) : (
            <ResetForm name={panel.account.name} reset={() => resetPassword(panel)} />
          )}
        </Dialog>
      )}
      {notice && (
        <div className="toast" role="status">
          <Check size={18} />
          {notice}
        </div>
      )}
    </DashboardShell>
  );
}

function AccountList({
  title,
  entries,
  resetAvailable,
  select,
}: {
  title: string;
  entries: (Operator & { email?: string; onlySelectedEvents?: boolean })[];
  resetAvailable: boolean;
  select: (account: Operator & { onlySelectedEvents?: boolean }, action: AccountAction) => void;
}) {
  return (
    <section className="users-section">
      <h2>{title}</h2>
      {entries.length ? (
        <ul className="users-list">
          {entries.map((entry) => (
            <li key={entry.id}>
              <div>
                <strong>{entry.name}</strong>
                {entry.email && <small>{entry.email}</small>}
                {entry.permissions?.includes("admin") && <small>Administrador completo</small>}
                {entry.mustChangePassword && <small>Troca de senha pendente</small>}
                {entry.onlySelectedEvents !== undefined && (
                  <small>
                    {entry.onlySelectedEvents ? "Somente eventos selecionados" : "Equipe padrão"}
                  </small>
                )}
              </div>
              <div className="publication-buttons">
                {entry.permissions && (
                  <button className="button outline" onClick={() => select(entry, "permissions")}>
                    <Shield size={16} /> Permissões
                  </button>
                )}
                {entry.onlySelectedEvents !== undefined && (
                  <button
                    className="button outline"
                    type="button"
                    onClick={() => select(entry, "visibility")}
                  >
                    <Eye size={16} /> Visibilidade
                  </button>
                )}
                <button
                  className="button outline"
                  type="button"
                  disabled={!resetAvailable}
                  onClick={() => select(entry, "reset")}
                >
                  <KeyRound size={16} /> Resetar senha
                </button>
                <button
                  className="button outline danger-light"
                  type="button"
                  onClick={() => select(entry, "remove")}
                >
                  <Trash2 size={16} /> Excluir usuário
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="dialog-subtitle">Nenhuma conta cadastrada.</p>
      )}
    </section>
  );
}

function RemoveUserForm({ name, remove }: { name: string; remove: () => Promise<void> }) {
  const { busy, error, submit } = useSubmit();
  return (
    <form method="post" onSubmit={(event) => void submit(event, remove)}>
      <h2 id="dialog-title">Excluir usuário?</h2>
      <p className="dialog-subtitle">
        A conta de {name} será excluída e perderá o acesso imediatamente. Esta ação não pode ser
        desfeita.
      </p>
      <p className="dialog-subtitle">
        Os eventos e os registros anteriores de participação serão preservados no histórico.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button className="button danger" disabled={busy}>
          <Trash2 size={16} />
          {busy ? "Excluindo…" : "Confirmar exclusão"}
        </button>
      </div>
    </form>
  );
}

function VisibilityForm({
  name,
  initial,
  save,
}: {
  name: string;
  initial: boolean;
  save: (value: boolean) => Promise<void>;
}) {
  const [onlySelected, setOnlySelected] = useState(initial);
  const { busy, error, submit } = useSubmit();
  return (
    <form method="post" onSubmit={(event) => void submit(event, () => save(onlySelected))}>
      <h2 id="dialog-title">Visibilidade de {name}</h2>
      <label className="audience-toggle">
        <input
          type="checkbox"
          checked={onlySelected}
          onChange={(e) => setOnlySelected(e.currentTarget.checked)}
        />{" "}
        Mostrar somente eventos em que eu selecionar esta pessoa
      </label>
      <p className="dialog-subtitle">
        Marcado: a pessoa fica fora das publicações para a equipe padrão. Para mostrar um evento,
        escolha o nome dela ao definir quem pode ver.
      </p>
      <p className="dialog-subtitle">
        Desmarcado: a pessoa vê as publicações da equipe padrão e os eventos em que for selecionada.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button className="button primary" disabled={busy}>
          {busy ? "Salvando…" : "Salvar visibilidade"}
        </button>
      </div>
    </form>
  );
}

function ResetForm({ name, reset }: { name: string; reset: () => Promise<void> }) {
  const { busy, error, submit } = useSubmit();
  return (
    <form method="post" onSubmit={(event) => void submit(event, reset)}>
      <h2 id="dialog-title">Resetar senha de {name}</h2>
      <p className="dialog-subtitle">
        A conta receberá a senha temporária padrão. As sessões atuais serão encerradas e a pessoa
        precisará escolher outra senha no próximo acesso.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button className="button primary" type="submit" disabled={busy}>
          {busy ? "Resetando…" : "Confirmar reset"}
        </button>
      </div>
    </form>
  );
}

function PermissionsForm({
  account,
  save,
}: {
  account: Operator;
  save: (permissions: string[]) => Promise<void>;
}) {
  const { busy, error, submit } = useSubmit();
  return (
    <form
      onSubmit={(e) => void submit(e, (fields) => save(fields.getAll("permissions").map(String)))}
    >
      <h2 id="dialog-title">Permissões de {account.name}</h2>
      <p className="dialog-subtitle">Escolha quais áreas esta pessoa pode administrar.</p>
      <div className="form-fields">
        {[
          ["agenda", "Agenda, equipe e calendário"],
          ["clients", "Clientes"],
          ["site", "Publicação e edição do site"],
          ["admin", "Administração completa, incluindo usuários e segurança"],
        ].map(([value, label]) => (
          <label key={value} className="audience-toggle">
            <input
              type="checkbox"
              name="permissions"
              value={value}
              defaultChecked={account.permissions?.includes(value)}
            />
            {label}
          </label>
        ))}
        <p className="dialog-subtitle">
          Administração completa libera todas as áreas, mesmo que as outras opções estejam
          desmarcadas.
        </p>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button className="button primary" disabled={busy}>
          Salvar permissões
        </button>
      </div>
    </form>
  );
}
function InvitePhotographer() {
  const { busy, error, submit } = useSubmit();
  const [invite, setInvite] = useState("");
  return (
    <form
      onSubmit={(e) =>
        void submit(e, async (fields) => {
          const result = await apiRequest<{ invite: string }>(
            {
              action: "invite",
              email: fields.get("email"),
              onlySelectedEvents: fields.get("restricted") === "on",
            },
            "/api/usuarios",
          );
          setInvite(result.invite);
        })
      }
    >
      <h2 id="dialog-title">Convidar fotógrafo</h2>
      {invite ? (
        <div className="form-fields">
          <p>
            Envie este link para a pessoa. Ele vale por 48 horas, permite um cadastro e só aceita o
            e-mail informado.
          </p>
          <label>
            Link individual
            <input readOnly value={invite} onFocus={(e) => e.currentTarget.select()} />
          </label>
          <button
            type="button"
            className="button outline"
            onClick={() => void navigator.clipboard.writeText(invite).catch(() => {})}
          >
            Copiar link
          </button>
        </div>
      ) : (
        <>
          <div className="form-fields">
            <label>
              E-mail do fotógrafo
              <input name="email" type="email" required maxLength={254} />
            </label>
            <label className="audience-toggle">
              <input name="restricted" type="checkbox" /> Mostrar somente eventos em que eu
              selecionar esta pessoa
            </label>
            <p className="dialog-subtitle">
              O convite é individual, válido por 48 horas e pode ser usado uma vez.
            </p>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="dialog-actions">
            <button className="button primary" disabled={busy}>
              {busy ? "Preparando…" : "Gerar convite"}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
