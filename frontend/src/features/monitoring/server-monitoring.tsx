"use client";
import { useEffect, useState } from "react";
import { Activity, ArrowUpRight, RefreshCw } from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import "@/features/monitoring/server-monitoring.css";
type Day = { date: string; usd: number; projectUsd: number; partial: boolean };
type Data = {
  status: string;
  updatedAt: string | null;
  error?: string;
  warning?: string;
  workspaceName?: string;
  plan?: string;
  includedUsd?: number | null;
  currentUsd?: number;
  forecastUsd?: number;
  softLimitUsd?: number | null;
  periodStart?: string;
  periodEnd?: string;
  days?: Day[];
  projects?: { id: string; name: string; usd: number; deleted: boolean }[];
  resources?: { label: string; usd: number }[];
};
const money = (value: number | undefined | null) =>
  value == null
    ? "—"
    : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "USD" }).format(value);
const dayLabel = (date: string) => date.slice(5).split("-").reverse().join("/");
const periodLabel = (date: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Belem",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(date));
export function ServerMonitoring() {
  const [data, setData] = useState<Data | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [view, setView] = useState("daily"),
    [scope, setScope] = useState("workspace");
  async function load() {
    setLoading(true);
    try {
      setData(await apiRequest<Data>(undefined, "/api/monitoramento"));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível atualizar o monitoramento.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 300000);
    return () => clearInterval(timer);
  }, []);
  const days = data?.days || [],
    value = (day: Day) => (scope === "workspace" ? day.usd : day.projectUsd);
  const bars =
    view === "daily"
      ? days.map((day) => ({
          label: dayLabel(day.date) + (day.partial ? "*" : ""),
          usd: value(day),
        }))
      : [
          { label: "7 dias anteriores", usd: days.slice(0, 7).reduce((n, d) => n + value(d), 0) },
          { label: "Últimos 7 dias*", usd: days.slice(7).reduce((n, d) => n + value(d), 0) },
        ];
  const max = Math.max(0.01, ...bars.map((row) => row.usd)),
    connected = !!data?.updatedAt;
  return (
    <main className="main server-monitoring">
      <header className="monitor-heading">
        <div>
          <span className="eyebrow">Infraestrutura Alpha Set</span>
          <h1>Monitoramento do servidor</h1>
          <p>Consumo da Railway em dólar, com histórico diário e comparação semanal.</p>
        </div>
        <a
          className="button outline"
          href="https://railway.com/workspace/usage"
          target="_blank"
          rel="noopener noreferrer"
        >
          Abrir Railway
          <ArrowUpRight size={16} />
        </a>
      </header>
      <div className="monitor-updated">
        <span>
          <Activity size={15} />
          {connected
            ? `Última consulta: ${new Date(data!.updatedAt!).toLocaleString("pt-BR", { timeZone: "America/Belem" })} (Belém)`
            : "Conexão da integração"}
        </span>
        <button className="button outline" disabled={loading} onClick={() => void load()}>
          <RefreshCw size={15} />
          {loading ? "Atualizando..." : "Atualizar"}
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {data?.error && (
        <p className="monitor-notice" role="status">
          {data.error}
        </p>
      )}
      {!data && !error && <p role="status">Consultando o servidor...</p>}
      {data?.status === "not_configured" && (
        <section className="monitor-connection">
          <h2>Falta autorizar a conexão com a Railway</h2>
          <p>
            A tela está preparada para consultar o consumo real. A atualização automática precisa de
            uma credencial da Railway configurada de forma segura no backend.
          </p>
          <p>
            Depois da conexão, este painel mostrará os últimos 14 dias, o comparativo semanal, os
            custos por projeto e o alerta configurado na Railway. Até lá, consulte os valores pelo
            botão Abrir Railway.
          </p>
          <p>A chave não deve ser colocada nos campos do site nem enviada pelo chat.</p>
        </section>
      )}
      {connected && (
        <>
          <div className="monitor-cards">
            <article>
              <span>Consumo no ciclo · conta toda</span>
              <strong>{money(data?.currentUsd)}</strong>
              <small>
                {data?.periodStart && periodLabel(data.periodStart)} a{" "}
                {data?.periodEnd && periodLabel(data.periodEnd)}
              </small>
            </article>
            <article>
              <span>Previsão de consumo do ciclo</span>
              <strong>{money(data?.forecastUsd)}</strong>
              <small>Estimativa da Railway, sujeita a atualização</small>
            </article>
            <article>
              <span>Consumo incluído · {data?.plan}</span>
              <strong>{money(data?.includedUsd)}</strong>
              <small>O uso extra é cobrado conforme o plano</small>
            </article>
            <article>
              <span>Alerta de consumo da conta</span>
              <strong>{money(data?.softLimitUsd)}</strong>
              <small>Aviso enviado pela Railway ao atingir o valor</small>
            </article>
          </div>
          <section className="monitor-history">
            <div className="monitor-history-top">
              <h2>Histórico de consumo</h2>
              <div>
                <label>
                  Visualização
                  <select
                    aria-label="Visualização do consumo"
                    value={view}
                    onChange={(e) => setView(e.target.value)}
                  >
                    <option value="daily">Diária · últimos 14 dias</option>
                    <option value="weekly">Semanal · comparação de 7 dias</option>
                  </select>
                </label>
                <label>
                  Abrangência
                  <select
                    aria-label="Abrangência do consumo"
                    value={scope}
                    onChange={(e) => setScope(e.target.value)}
                  >
                    <option value="workspace">Conta Railway · todos os projetos</option>
                    <option value="project">Somente o sistema Alpha Set</option>
                  </select>
                </label>
              </div>
            </div>
            <div
              className="monitor-chart"
              role="img"
              aria-label={`Consumo ${view === "daily" ? "diário" : "semanal"} em dólares. Valores detalhados na tabela abaixo.`}
            >
              {bars.map((row) => (
                <div className="monitor-chart-column" key={row.label}>
                  <strong>{money(row.usd)}</strong>
                  <div className="monitor-chart-track">
                    <span
                      style={{ height: `${row.usd ? Math.max(2, (row.usd / max) * 100) : 0}%` }}
                    />
                  </div>
                  <small>{row.label}</small>
                </div>
              ))}
            </div>
            <p className="monitor-fine">
              * Inclui o dia atual, ainda parcial. Os horários usam Belém. Valores de infraestrutura
              calculados a partir das medições oficiais; podem ser ajustados pela Railway.
            </p>
            <div className="monitor-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Período</th>
                    <th>Consumo em US$</th>
                  </tr>
                </thead>
                <tbody>
                  {bars.map((row) => (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      <td>{money(row.usd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <div className="monitor-breakdowns">
            <section>
              <h2>Projetos · ciclo atual</h2>
              {data?.projects?.map((project) => (
                <div className="monitor-line" key={project.id}>
                  <span>
                    {project.name}
                    {project.deleted ? " · removido" : ""}
                  </span>
                  <strong>{money(project.usd)}</strong>
                </div>
              ))}
            </section>
            <section>
              <h2>Recursos · conta toda</h2>
              {data?.resources?.map((resource) => (
                <div className="monitor-line" key={resource.label}>
                  <span>{resource.label}</span>
                  <strong>{money(resource.usd)}</strong>
                </div>
              ))}
            </section>
          </div>
          <p className="monitor-fine">
            {data?.warning} O servidor consulta a Railway no máximo a cada cinco minutos. Esta
            página é restrita às contas administrativas.
          </p>
        </>
      )}
    </main>
  );
}
