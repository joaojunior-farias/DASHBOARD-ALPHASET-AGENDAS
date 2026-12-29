import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { createServer } from "node:net";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { root, childEnvironment, validateProfile } from "./config.mjs";
import {
  databaseIdentity,
  assertDatabaseEnvironment,
} from "../../backend/src/shared/environment/environment.ts";

export const railwayBinary = resolve(
  root,
  "node_modules/@railway/cli/bin",
  process.platform === "win32" ? "railway.exe" : "railway",
);
export function tunnelConnection(output, port) {
  for (const match of stripVTControlCharacters(output).matchAll(
    /postgres(?:ql)?:\/\/[^\s<>"']+/g,
  )) {
    try {
      const url = new URL(match[0]);
      if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.port === String(port))
        return url.href;
    } catch {
      /* Aguarda uma URL completa quando a saída é entregue em blocos. */
    }
  }
  return null;
}
async function closeSshListener(port) {
  try {
    const { stdout } = await promisify(execFile)("lsof", [
      "-nP",
      "-t",
      `-iTCP:${port}`,
      "-sTCP:LISTEN",
    ]);
    for (const value of new Set(stdout.trim().split(/\s+/))) {
      if (!/^\d+$/.test(value)) continue;
      const { stdout: command } = await promisify(execFile)("ps", ["-p", value, "-o", "command="]);
      if (
        command.includes("ssh.railway.com") &&
        command.includes(`127.0.0.1:${port}:127.0.0.1:5432`)
      )
        process.kill(Number(value), "SIGTERM");
    }
  } catch (error) {
    if (![1, "ESRCH", "ENOENT"].includes(error.code)) throw error;
  }
}
async function requireFreePort(port) {
  await new Promise((resolvePromise, reject) => {
    const server = createServer();
    server.once("error", () =>
      reject(new Error(`A porta do túnel ${port} está ocupada. Encerre a execução anterior.`)),
    );
    server.listen(port, "127.0.0.1", () => server.close(resolvePromise));
  });
}
/** Evita transformar uma troca acidental de IDs em acesso de escrita à produção. */
export function validateTunnelTarget(profile, definitions) {
  const target = definitions[profile];
  if (
    !["desenvolvimento", "homologacao", "production"].includes(profile) ||
    !target ||
    !definitions.production
  )
    throw new Error("Ambiente de túnel não cadastrado.");
  if (
    profile !== "production" &&
    (target.environment === definitions.production.environment ||
      target.database === definitions.production.database)
  )
    throw new Error("Produção não pode ser usada como banco de um perfil de testes.");
  const other =
    profile === "desenvolvimento"
      ? definitions.homologacao
      : profile === "homologacao"
        ? definitions.desenvolvimento
        : null;
  if (
    other &&
    (target.environment === other.environment ||
      target.database === other.database ||
      target.port === other.port)
  )
    throw new Error(
      "Desenvolvimento e homologação precisam de ambientes, bancos e portas de túnel diferentes.",
    );
  return target;
}
export async function openTunnel(profile, { onExit = () => {} } = {}) {
  const definitions = JSON.parse(
    await readFile(resolve(root, "ops/railway-environments.json"), "utf8"),
  );
  const target = validateTunnelTarget(profile, definitions);
  await requireFreePort(target.port);
  const { stdout } = await promisify(execFile)(
    railwayBinary,
    [
      "service",
      "list",
      "--project",
      definitions.project,
      "--environment",
      target.environment,
      "--json",
    ],
    { cwd: root, env: childEnvironment({}), maxBuffer: 1000000 },
  );
  const service = JSON.parse(stdout).find((service) => service.id === target.database);
  if (!service) throw new Error("O banco não foi encontrado no ambiente cadastrado.");
  const child = spawn(
    railwayBinary,
    [
      "connect",
      service.name,
      "--project",
      definitions.project,
      "--environment",
      target.environment,
      "--tunnel-only",
      "--ssh",
      "--port",
      String(target.port),
    ],
    {
      cwd: root,
      env: childEnvironment({ NO_COLOR: "1" }),
      detached: process.platform !== "win32",
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let closing = false;
  const close = async () => {
    closing = true;
    child.kill("SIGINT");
    await closeSshListener(target.port);
  };
  const connectionString = await new Promise((resolvePromise, reject) => {
    let output = "",
      ready = false;
    const timeout = setTimeout(() => {
      close();
      reject(
        new Error(
          "Não foi possível abrir o túnel. Execute npm run railway:login e confira o banco do ambiente.",
        ),
      );
    }, 45000);
    const consume = (data) => {
      output = (output + data.toString()).slice(-30000);
      const connection = tunnelConnection(output, target.port);
      if (connection && !ready) {
        ready = true;
        clearTimeout(timeout);
        resolvePromise(connection);
        output = "";
      }
    };
    child.stdout.on("data", consume);
    child.stderr.on("data", consume);
    child.once("error", () => {
      clearTimeout(timeout);
      reject(
        new Error(
          "CLI Railway indisponível. Instale as dependências da raiz e execute npm run railway:login.",
        ),
      );
    });
    child.once("exit", () => {
      clearTimeout(timeout);
      if (!ready)
        reject(
          new Error("O túnel Railway encerrou antes de conectar. Confira o login e o ambiente."),
        );
      else if (!closing) onExit();
    });
  });
  return { connectionString, close };
}
export async function connectedProfile(profile, options) {
  const config = await validateProfile(profile);
  if (config.CONNECTION_MODE !== "railway-tunnel") return { config, close: () => {} };
  const tunnel = await openTunnel(profile, options);
  const identity = databaseIdentity(tunnel.connectionString);
  const connected = {
    ...config,
    DATABASE_URL: tunnel.connectionString,
    DATABASE_EXPECTED_HOST: identity.host,
    DATABASE_EXPECTED_PORT: identity.port,
    DATABASE_EXPECTED_NAME: identity.database,
  };
  assertDatabaseEnvironment(connected);
  return { config: connected, close: tunnel.close };
}
