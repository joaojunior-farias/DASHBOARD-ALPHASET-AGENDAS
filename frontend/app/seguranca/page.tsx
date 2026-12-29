import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { requestSite } from "@/server/config";
import { dashboardSession } from "@/server/dashboard-session";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { callBackend } from "@/server/backend";
export default async function Page() {
  const incoming = await headers();
  if (requestSite(incoming)?.kind !== "dashboard") notFound();
  const session = await dashboardSession(incoming);
  if (!session) redirect("/entrar");
  if (!session.permissions.includes("admin")) notFound();
  const response = await callBackend(incoming, "/api/seguranca");
  const data = response.ok
    ? ((await response.json()) as {
        events: { id: string; action: string; actor: string; target: string; createdAt: string }[];
      })
    : null;
  return (
    <DashboardShell area="security">
      <main className="main">
        <h1>Segurança e atividades</h1>
        <p>
          Últimas 100 atividades administrativas. Senhas, códigos de autenticação e tokens não são
          registrados.
        </p>
        <p>
          O dashboard exige autenticação em duas etapas. As sessões encerram após 30 minutos sem
          atividade e têm duração máxima de oito horas.
        </p>
        {data ? (
          <div style={{ overflowX: "auto", marginTop: 25 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", background: "white" }}>
              <thead>
                <tr>
                  {["Data (Belém)", "Ação", "Conta", "Destino"].map((label) => (
                    <th
                      key={label}
                      style={{ textAlign: "left", padding: 12, borderBottom: "1px solid #ddd" }}
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.events.map((event) => (
                  <tr key={event.id}>
                    {[
                      new Date(event.createdAt).toLocaleString("pt-BR", {
                        timeZone: "America/Belem",
                      }),
                      event.action,
                      event.actor === "master" ? "Conta master" : event.actor,
                      event.target,
                    ].map((value, i) => (
                      <td
                        key={i}
                        style={{ padding: 12, borderBottom: "1px solid #eee", fontSize: 12 }}
                      >
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.events.length && <p>Nenhuma atividade registrada.</p>}
          </div>
        ) : (
          <p role="alert">Não foi possível consultar as atividades.</p>
        )}
      </main>
    </DashboardShell>
  );
}
