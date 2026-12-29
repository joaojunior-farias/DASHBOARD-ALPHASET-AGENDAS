import test from "node:test";
import assert from "node:assert/strict";
import {
  usageCost,
  monitoringDays,
  monitoringQuery,
  fetchMonitoring,
} from "../dist/integrations/railway/monitor.service.js";

test("custos usam as unidades oficiais do CLI, inclusive volume e backup", () => {
  assert.equal(usageCost([{ measurement: "MEMORY_USAGE_GB", value: 43200 }]), 10);
  assert.equal(usageCost([{ measurement: "CPU_USAGE", value: 43200 }]), 20);
  assert.equal(usageCost([{ measurement: "NETWORK_TX_GB", value: 10 }]), 0.5);
  assert.equal(
    usageCost([
      { measurement: "DISK_USAGE_GB", value: 43200 },
      { measurement: "BACKUP_USAGE_GB", value: 43200 },
    ]),
    0.3,
  );
  assert.equal(
    usageCost([
      { measurement: "CPU_USAGE", value: -5 },
      { measurement: "UNKNOWN", value: 100 },
    ]),
    0,
  );
});

test("histórico respeita Belém, virada do ano e dia parcial", () => {
  const before = monitoringDays(new Date("2027-01-01T02:59:59Z"));
  assert.equal(before.length, 14);
  assert.equal(before[13].date, "2026-12-31");
  assert.equal(before[13].start, "2026-12-31T03:00:00.000Z");
  assert.equal(before[13].end, "2027-01-01T02:59:59.000Z");
  const after = monitoringDays(new Date("2027-01-01T03:00:01Z"));
  assert.equal(after[13].date, "2027-01-01");
  assert.equal(after[12].end, after[13].start);
  assert.equal(after.filter((d) => d.partial).length, 1);
  assert.equal((monitoringQuery(after).match(/day\d+:usage/g) || []).length, 14);
});

function fixture({ incomplete = false } = {}) {
  const context = {
    workspace: {
      name: "Workspace teste",
      plan: "PRO",
      customer: {
        currentUsage: 5.9,
        billingPeriod: { start: "2026-12-04T00:00:00Z", end: "2027-01-04T00:00:00Z" },
        usageLimit: { softLimit: 15, hardLimit: null },
        privateEmail: "privado@example.test",
      },
    },
  };
  const row = (id, value) => ({ measurement: "NETWORK_TX_GB", value, tags: { projectId: id } });
  const usage = {
    usage: [row("alpha", 60), row("other", 40)],
    estimatedUsage: [{ measurement: "NETWORK_TX_GB", estimatedValue: 140 }],
    projects: {
      edges: [
        { node: { id: "alpha", name: "Alpha", deletedAt: null } },
        { node: { id: "other", name: "Outro", deletedAt: "2026-12-20" } },
      ],
    },
  };
  for (let i = 0; i < 14; i++) usage["day" + i] = [row("alpha", 2), row("other", 1)];
  if (incomplete) delete usage.day3;
  const calls = [];
  return {
    calls,
    request: async (query, variables, token) => {
      calls.push({ query, variables, token });
      return calls.length === 1 ? context : usage;
    },
  };
}

test("totais, previsão e projetos derivam dos dados, sem expor informações privadas", async () => {
  const { calls, request } = fixture();
  const data = await fetchMonitoring(
    "workspace-test",
    "synthetic-token",
    "alpha",
    request,
    new Date("2026-12-29T00:00:00Z"),
  );
  assert.equal(data.status, "connected");
  assert.equal(data.currentUsd, 5.9);
  assert.ok(Math.abs(data.forecastUsd - 7.9) < 1e-10);
  assert.equal(data.includedUsd, 20);
  assert.equal(data.softLimitUsd, 15);
  assert.equal(data.days[13].date, "2026-12-28");
  assert.ok(Math.abs(data.days[0].usd - 0.15) < 1e-10);
  assert.equal(data.days[0].projectUsd, 0.1);
  assert.deepEqual(
    data.projects.map((p) => [p.name, p.usd, p.deleted]),
    [
      ["Alpha", 3, false],
      ["Outro", 2, true],
    ],
  );
  assert.equal(data.resources.find((r) => r.label === "Tráfego de saída").usd, 5);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].variables.s13, "2026-12-28T03:00:00.000Z");
  assert.equal(calls[1].variables.e13, "2026-12-29T00:00:00.000Z");
  assert.doesNotMatch(JSON.stringify(data), /synthetic-token|privateEmail|privado@example/);
});

test("resposta incompleta ou erro não são transformados em consumo zero", async () => {
  const { request } = fixture({ incomplete: true });
  await assert.rejects(
    fetchMonitoring("workspace", "token", "alpha", request),
    /Histórico incompleto/,
  );
  await assert.rejects(
    fetchMonitoring("workspace", "token", "alpha", async () => {
      throw new Error("falhou");
    }),
    /falhou/,
  );
});
