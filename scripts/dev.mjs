import { watch } from "node:fs";
import { connectedProfile } from "./local/tunnel.mjs";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { root, childEnvironment } from "./local/config.mjs";
import {
  addresses,
  backendEnvironment,
  frontendEnvironment,
  prepareFrontend,
  mirrorSource,
} from "./local/runtime.mjs";

function argumentsFor(values) {
  let profile = "desenvolvimento",
    apps = ["gestor", "agenda", "site"];
  for (let i = 0; i < values.length; i++) {
    if (values[i] === "--ambiente") profile = values[++i];
    else if (values[i] === "--apps") apps = values[++i]?.split(",");
    else
      throw new Error(
        `Opção desconhecida: ${values[i]}. Use --apps gestor,agenda,site e --ambiente desenvolvimento.`,
      );
  }
  if (!apps?.length || apps.some((app) => !["gestor", "agenda", "site", "api"].includes(app)))
    throw new Error("Escolha gestor, agenda e/ou site.");
  return { profile, apps };
}
async function freePort(port) {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", () =>
      reject(
        new Error(`A porta ${port} está ocupada. Encerre a execução anterior antes de iniciar.`),
      ),
    );
    server.listen(port, "127.0.0.1", () => server.close(resolve));
  });
}
const children = [];
const watchers = [];
let stopping = false;
let closeTunnel = () => {};
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  closeTunnel();
  for (const watcher of watchers) watcher.close();
  for (const child of children) child.kill("SIGTERM");
  process.exitCode = code;
  const timer = setTimeout(() => {
    for (const child of children) child.kill("SIGKILL");
  }, 5000);
  timer.unref();
}
function launch(label, args, cwd, env) {
  const child = spawn(process.execPath, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
  children.push(child);
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (data) => process.stdout.write(`[${label}] ${data}`));
  child.on("error", () => {
    console.error(`Não foi possível iniciar ${label}.`);
    stop(1);
  });
  child.on("exit", (code) => {
    if (!stopping) {
      console.error(`${label} encerrou (${code ?? "sinal"}).`);
      stop(code || 1);
    }
  });
  return child;
}
try {
  const { profile, apps } = argumentsFor(process.argv.slice(2));
  const profileConnection = await connectedProfile(profile, {
    onExit: () => {
      console.error("O túnel privado encerrou.");
      stop(1);
    },
  });
  const config = profileConnection.config;
  closeTunnel = profileConnection.close;
  const internal = apps.some((app) => app === "gestor" || app === "agenda"),
    publicSite = apps.includes("site");
  await Promise.all(
    [3001, ...(internal ? [3000] : []), ...(publicSite ? [3002] : [])].map(freePort),
  );
  const backend = resolve(root, "backend");
  await new Promise((resolvePromise, reject) => {
    const build = spawn(process.execPath, ["node_modules/typescript/bin/tsc"], {
      cwd: backend,
      env: childEnvironment({}),
      stdio: "inherit",
    });
    build.once("error", reject);
    build.once("exit", (code) =>
      code === 0 ? resolvePromise() : reject(new Error("Falha no build do backend.")),
    );
  });
  const { default: pg } = await import("../backend/node_modules/pg/lib/index.js");
  const { Client } = pg;
  const connection = new Client({
    connectionString: config.DATABASE_URL,
    connectionTimeoutMillis: 8000,
    options: "-c default_transaction_read_only=on",
  });
  try {
    await connection.connect();
    await connection.query("SELECT 1");
  } catch {
    throw new Error(
      "Não foi possível acessar o banco deste perfil. Confira o PostgreSQL de testes e sua URL pública.",
    );
  } finally {
    await connection.end().catch(() => {});
  }
  process.once("SIGINT", () => stop());
  process.once("SIGTERM", () => stop());
  const env = backendEnvironment(config);
  launch(
    "TypeScript",
    ["node_modules/typescript/bin/tsc", "--watch", "--preserveWatchOutput"],
    backend,
    env,
  );
  launch("API", ["--watch", "dist/index.js"], backend, env);
  const runtimes = [];
  for (const mode of [...(internal ? ["internal"] : []), ...(publicSite ? ["public"] : [])]) {
    const directory = await prepareFrontend(mode);
    runtimes.push(directory);
    launch(
      mode === "public" ? "Site" : "Gestor/Agenda",
      [
        resolve(root, "frontend/node_modules/next/dist/bin/next"),
        "dev",
        directory,
        "--webpack",
        "--hostname",
        "127.0.0.1",
        "--port",
        mode === "public" ? "3002" : "3000",
      ],
      directory,
      frontendEnvironment(config, mode),
    );
  }
  for (const source of ["app", "src", "public"])
    watchers.push(
      watch(resolve(root, "frontend", source), { recursive: true }, (_event, filename) => {
        void mirrorSource(source, filename, runtimes).catch(() =>
          console.error("Não foi possível sincronizar uma alteração. Reinicie o comando local."),
        );
      }),
    );
  watchers.push(
    watch(resolve(root, "frontend/proxy.ts"), () => {
      void mirrorSource("", "proxy.ts", runtimes).catch(() =>
        console.error("Reinicie para atualizar o proxy local."),
      );
    }),
  );
  console.log(`\nAmbiente: ${profile}. Banco remoto isolado. Ctrl+C encerra todos os processos.`);
  for (const app of apps) console.log(`${app}: ${addresses[app]}`);
  if (publicSite)
    console.log(`Esporte: ${addresses.site}/esporte\nStudio: ${addresses.site}/studio`);
} catch (error) {
  console.error(error.message);
  stop(1);
}
