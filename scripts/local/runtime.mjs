import {
  copyFile,
  mkdir,
  readFile,
  symlink,
  lstat,
  writeFile,
  cp,
  unlink,
  rm,
} from "node:fs/promises";
import { resolve } from "node:path";
import { root, childEnvironment } from "./config.mjs";

export const addresses = {
  gestor: "http://localhost:3000",
  agenda: "http://127.0.0.1:3000",
  site: "http://localhost:3002",
  backend: "http://127.0.0.1:3001",
  api: "http://127.0.0.1:3001",
};
export function frontendEnvironment(config, mode) {
  const common = {
    APP_ENV: config.APP_ENV,
    SITE_PREVIEW_ENABLED: config.SITE_PREVIEW_ENABLED,
    BACKEND_URL: addresses.backend,
    SITE_URL: addresses.site,
    FRONTEND_MODE: mode,
    NEXT_TELEMETRY_DISABLED: "1",
  };
  return childEnvironment(
    mode === "public"
      ? { ...common, API_PUBLIC_TOKEN: config.API_PUBLIC_TOKEN }
      : {
          ...common,
          DASHBOARD_URL: addresses.gestor,
          AGENDA_URL: addresses.agenda,
          API_SERVICE_TOKEN: config.API_SERVICE_TOKEN,
        },
  );
}
export function backendEnvironment(config) {
  return childEnvironment(config, {
    HOST: "127.0.0.1",
    PORT: "3001",
    DASHBOARD_URL: addresses.gestor,
    AGENDA_URL: addresses.agenda,
    SITE_URL: addresses.site,
  });
}

/** Cada frontend tem cache, tipos e cópias de execução próprias; o editor altera apenas as fontes. */
export async function prepareFrontend(mode) {
  if (!["internal", "public"].includes(mode)) throw new Error("Frontend inválido.");
  const directory = resolve(root, ".local/frontends", mode);
  await mkdir(directory, { recursive: true });
  for (const name of ["node_modules"]) {
    const path = resolve(directory, name),
      target = resolve(root, "frontend", name);
    try {
      const stat = await lstat(path);
      if (!stat.isSymbolicLink())
        throw new Error(`O runtime contém um arquivo inesperado: ${name}.`);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await symlink(target, path, name.endsWith(".ts") ? "file" : "dir");
    }
  }
  for (const name of ["app", "src", "public", "proxy.ts"]) {
    const destination = resolve(directory, name);
    try {
      if ((await lstat(destination)).isSymbolicLink()) await unlink(destination);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    await cp(resolve(root, "frontend", name), destination, {
      recursive: true,
      filter: (source) =>
        !source.split("/").at(-1).startsWith("._") && source.split("/").at(-1) !== ".DS_Store",
    });
  }
  for (const name of ["package.json", "tsconfig.json"])
    await copyFile(resolve(root, "frontend", name), resolve(directory, name));
  const original = await readFile(resolve(root, "frontend/next.config.ts"), "utf8");
  const marker = 'fileURLToPath(new URL(".", import.meta.url))';
  if (!original.includes(marker))
    throw new Error("Atualize o adaptador local após alterar o turbopack.root do Next.");
  await writeFile(
    resolve(directory, "next.config.ts"),
    original.replace(marker, JSON.stringify(root)),
  );
  return directory;
}

/** Sincroniza somente as fontes alteradas nos projetos Next de desenvolvimento. */
export async function mirrorSource(directory, filename, runtimes) {
  if (
    !filename ||
    filename
      .split(/[\\/]/)
      .some((part) => part.startsWith("._") || part === ".DS_Store" || part === "..")
  )
    return;
  const source = resolve(root, "frontend", directory, filename);
  for (const runtime of runtimes) {
    const destination = resolve(runtime, directory, filename);
    try {
      await mkdir(resolve(destination, ".."), { recursive: true });
      await cp(source, destination, { recursive: true });
    } catch (error) {
      if (error.code === "ENOENT") await rm(destination, { recursive: true, force: true });
      else throw error;
    }
  }
}
