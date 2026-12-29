import assert from "node:assert/strict";
import test from "node:test";
import { requestSite } from "../src/server/config.ts";
test("cada deploy aceita exclusivamente os domínios de seu papel", () => {
  process.env.SITE_URL = "https://alphasetstudio.com.br";
  process.env.DASHBOARD_URL = "https://dashboard.alphasetstudio.com.br";
  process.env.AGENDA_URL = "https://agenda.alphasetstudio.com.br";
  const site = (host) =>
    requestSite(new Headers({ host, "x-forwarded-host": "dashboard.alphasetstudio.com.br" }));
  process.env.FRONTEND_MODE = "public";
  assert.equal(site("alphasetstudio.com.br").kind, "site");
  assert.equal(site("www.alphasetstudio.com.br").kind, "site");
  assert.equal(site("dashboard.alphasetstudio.com.br"), null);
  assert.equal(site("agenda.alphasetstudio.com.br"), null);
  delete process.env.DASHBOARD_URL;
  delete process.env.AGENDA_URL;
  assert.equal(site("alphasetstudio.com.br").kind, "site");
  process.env.FRONTEND_MODE = "internal";
  process.env.DASHBOARD_URL = "https://dashboard.alphasetstudio.com.br";
  process.env.AGENDA_URL = "https://agenda.alphasetstudio.com.br";
  assert.equal(site("alphasetstudio.com.br"), null);
  assert.equal(site("www.alphasetstudio.com.br"), null);
  assert.equal(site("dashboard.alphasetstudio.com.br").kind, "dashboard");
  assert.equal(site("agenda.alphasetstudio.com.br").kind, "agenda");
  assert.equal(site("malicioso.example"), null);
});
