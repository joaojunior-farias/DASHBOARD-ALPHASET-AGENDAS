// Read-only queries and resource rates follow railwayapp/cli src/commands/usage.rs.
const endpoint = "https://backboard.railway.com/graphql/v2";
export const measurements = [
  "MEMORY_USAGE_GB",
  "CPU_USAGE",
  "NETWORK_TX_GB",
  "DISK_USAGE_GB",
  "BACKUP_USAGE_GB",
];
const prices: Record<string, number> = {
  MEMORY_USAGE_GB: 10 / 43200,
  CPU_USAGE: 20 / 43200,
  NETWORK_TX_GB: 0.05,
  DISK_USAGE_GB: 0.15 / 43200,
  BACKUP_USAGE_GB: 0.15 / 43200,
};
const labels: Record<string, string> = {
  MEMORY_USAGE_GB: "Memória",
  CPU_USAGE: "Processamento",
  NETWORK_TX_GB: "Tráfego de saída",
  DISK_USAGE_GB: "Armazenamento",
  BACKUP_USAGE_GB: "Backups",
};
type Usage = { measurement: string; value: number; tags?: { projectId?: string | null } };
export function usageCost(rows: Usage[]) {
  return rows.reduce(
    (sum, row) =>
      sum +
      (prices[row.measurement] || 0) * (Number.isFinite(row.value) ? Math.max(0, row.value) : 0),
    0,
  );
}
export function monitoringDays(now: Date) {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Belem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const midnight = new Date(date + "T03:00:00.000Z").getTime();
  return Array.from({ length: 14 }, (_, i) => {
    const start = new Date(midnight - (13 - i) * 86400000),
      end = new Date(Math.min(start.getTime() + 86400000, now.getTime()));
    return {
      date: start.toISOString().slice(0, 10),
      start: start.toISOString(),
      end: end.toISOString(),
      partial: i === 13,
    };
  });
}
const contextQuery = `query MonitorContext($workspaceId:String!){workspace(workspaceId:$workspaceId){name plan customer{currentUsage billingPeriod{start end} usageLimit{softLimit hardLimit}}}}`;
export function monitoringQuery(days: ReturnType<typeof monitoringDays>) {
  const declarations = days.flatMap((_, i) => [`$s${i}:DateTime!`, `$e${i}:DateTime!`]).join(",");
  const daily = days
    .map(
      (_, i) =>
        `day${i}:usage(workspaceId:$workspaceId,measurements:$measurements,groupBy:[PROJECT_ID],startDate:$s${i},endDate:$e${i},includeDeleted:true){measurement value tags{projectId}}`,
    )
    .join("\n");
  return `query Monitoring($workspaceId:String!,$measurements:[MetricMeasurement!]!,$startDate:DateTime!,$endDate:DateTime!,${declarations}){
    usage(workspaceId:$workspaceId,measurements:$measurements,groupBy:[PROJECT_ID],startDate:$startDate,endDate:$endDate,includeDeleted:true){measurement value tags{projectId}}
    estimatedUsage(workspaceId:$workspaceId,measurements:$measurements,includeDeleted:true){measurement estimatedValue}
    projects(first:100,includeDeleted:true,workspaceId:$workspaceId){edges{node{id name deletedAt}}}
    ${daily}
  }`;
}
async function graphql(query: string, variables: Record<string, unknown>, token: string) {
  const response = await fetch(endpoint, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: { "content-type": "application/json", authorization: "Bearer " + token },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) throw new Error(`Railway HTTP ${response.status}`);
  const text = await response.text();
  if (text.length > 2_000_000) throw new Error("Resposta excedeu o limite");
  const result = JSON.parse(text);
  if (result.errors?.length || !result.data) {
    // Fixed read-only queries contain no credentials. Keep provider diagnostics server-side,
    // bounded and redacted; the dashboard always receives the generic failure message.
    const details = (result.errors || [])
      .map((error: { message?: string }) => error.message || "Erro GraphQL")
      .join("; ")
      .split(token)
      .join("[redigido]")
      .replace(/[A-Za-z0-9_-]{32,}/g, "[redigido]")
      .slice(0, 500);
    throw new Error(
      `Railway ${query.match(/query\s+(\w+)/)?.[1] || "GraphQL"}: ${details || "Resposta sem dados"}`,
    );
  }
  return result.data;
}
export async function fetchMonitoring(
  workspaceId: string,
  token: string,
  mainProjectId: string,
  request = graphql,
  now = new Date(),
) {
  const { workspace } = await request(contextQuery, { workspaceId }, token);
  if (!workspace?.customer?.billingPeriod || !Number.isFinite(workspace.customer.currentUsage))
    throw new Error("Resumo indisponível");
  const customer = workspace.customer,
    period = customer.billingPeriod;
  if (!Number.isFinite(Date.parse(period.start)) || !Number.isFinite(Date.parse(period.end)))
    throw new Error("Ciclo inválido");
  const days = monitoringDays(now),
    variables: Record<string, unknown> = {
      workspaceId,
      measurements,
      startDate: period.start,
      endDate: period.end,
    };
  days.forEach((day, i) => {
    variables["s" + i] = day.start;
    variables["e" + i] = day.end;
  });
  const data = await request(monitoringQuery(days), variables, token);
  if (
    !Array.isArray(data.usage) ||
    !Array.isArray(data.estimatedUsage) ||
    days.some((_, i) => !Array.isArray(data["day" + i]))
  )
    throw new Error("Histórico incompleto");
  const usage = data.usage as Usage[],
    plan = String(workspace.plan),
    includedUsd = plan === "PRO" ? 20 : plan === "HOBBY" ? 5 : null;
  const projectNames = new Map<string, { name: string; deletedAt: string | null }>(
    (data.projects?.edges || []).map(
      (edge: { node: { id: string; name: string; deletedAt: string | null } }) => [
        edge.node.id,
        edge.node,
      ],
    ),
  );
  const projectIds = [
    ...new Set(usage.map((row) => row.tags?.projectId).filter((id): id is string => !!id)),
  ];
  const currentUsd = Math.max(0, customer.currentUsage),
    estimated = usageCost(
      data.estimatedUsage.map((row: { measurement: string; estimatedValue: number }) => ({
        measurement: row.measurement,
        value: row.estimatedValue,
      })),
    );
  return {
    status: "connected" as const,
    updatedAt: now.toISOString(),
    workspaceName: String(workspace.name),
    plan,
    includedUsd,
    currentUsd,
    forecastUsd: estimated + Math.max(0, currentUsd - usageCost(usage)),
    softLimitUsd: customer.usageLimit?.softLimit ?? null,
    hardLimitUsd: customer.usageLimit?.hardLimit ?? null,
    periodStart: period.start,
    periodEnd: period.end,
    mainProjectId,
    days: days.map((day, i) => ({
      date: day.date,
      partial: day.partial,
      usd: usageCost(data["day" + i]),
      projectUsd: usageCost(
        data["day" + i].filter((row: Usage) => row.tags?.projectId === mainProjectId),
      ),
    })),
    projects: projectIds
      .map((id) => ({
        id,
        name: projectNames.get(id)?.name || "Projeto removido",
        deleted: !!projectNames.get(id)?.deletedAt,
        usd: usageCost(usage.filter((row) => row.tags?.projectId === id)),
      }))
      .sort((a, b) => b.usd - a.usd),
    resources: measurements.map((measurement) => ({
      label: labels[measurement],
      usd: usageCost(usage.filter((row) => row.measurement === measurement)),
    })),
    warning:
      "Os valores diários são calculados a partir do uso de CPU, memória, rede, volume e backups. Outros produtos e ajustes da fatura podem gerar diferenças. O dia atual é parcial.",
  };
}
let cache: Awaited<ReturnType<typeof fetchMonitoring>> | null = null,
  checkedAt = 0,
  lastFailed = false,
  pending: Promise<unknown> | null = null;
export async function monitoringData() {
  const token = process.env.RAILWAY_MONITOR_API_TOKEN,
    workspace = process.env.RAILWAY_MONITOR_WORKSPACE_ID;
  if (!token || !workspace) return { status: "not_configured", updatedAt: null };
  if (!/^[a-f0-9-]{36}$/i.test(workspace))
    return {
      status: "unavailable",
      updatedAt: null,
      error: "Confira a configuração da integração no servidor.",
    };
  if (cache && Date.now() - checkedAt < (lastFailed ? 60000 : 300000))
    return lastFailed
      ? {
          ...cache,
          status: "stale",
          error: "A Railway não respondeu à atualização. Exibindo a última consulta válida.",
        }
      : cache;
  if (lastFailed && !cache && Date.now() - checkedAt < 60000)
    return {
      status: "unavailable",
      updatedAt: null,
      error: "Não foi possível consultar a Railway. Confira a conexão da integração.",
    };
  if (pending) return pending;
  pending = (async () => {
    try {
      const data = await fetchMonitoring(
        workspace,
        token,
        process.env.RAILWAY_MONITOR_PROJECT_ID || process.env.RAILWAY_PROJECT_ID || "",
      );
      cache = data;
      checkedAt = Date.now();
      lastFailed = false;
      return data;
    } catch (cause) {
      console.error(
        "Monitoramento Railway:",
        cause instanceof Error ? cause.message : "Falha desconhecida",
      );
      checkedAt = Date.now();
      lastFailed = true;
      return cache
        ? {
            ...cache,
            status: "stale",
            error: "A Railway não respondeu à atualização. Exibindo a última consulta válida.",
          }
        : {
            status: "unavailable",
            updatedAt: null,
            error: "Não foi possível consultar a Railway. Confira a conexão da integração.",
          };
    } finally {
      pending = null;
    }
  })();
  return pending;
}
