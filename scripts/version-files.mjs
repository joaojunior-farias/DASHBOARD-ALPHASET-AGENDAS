import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const packageNames = [
  ["", "sistema-gestor-alpha-set"],
  ["frontend", "sistema-gestor-alpha-set-frontend"],
  ["backend", "sistema-gestor-alpha-set-backend"],
];
const identifier = "(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)";
const semver = new RegExp(
  `^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)(?:-${identifier}(?:\\.${identifier})*)?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?$`,
);

export function validateVersion(version) {
  if (typeof version !== "string" || semver.exec(version)?.[0] !== version) {
    throw new Error("Informe uma versão SemVer válida, por exemplo: 1.1.1 ou 1.2.0-beta.1.");
  }
}

export async function readManifests(root = projectRoot) {
  const manifests = [];
  for (const [folder, name] of packageNames) {
    for (const file of ["package.json", "package-lock.json"]) {
      const path = resolve(root, folder, file);
      const data = JSON.parse(await readFile(path, "utf8"));
      if (file === "package-lock.json" && !data.packages?.[""]) {
        throw new Error(`Lockfile sem pacote raiz: ${path}`);
      }
      manifests.push({ path, name, data });
    }
  }
  return manifests;
}

export async function checkVersions(root = projectRoot) {
  const manifests = await readManifests(root);
  const version = manifests[0].data.version;
  validateVersion(version);
  for (const { path, name, data } of manifests) {
    const records = data.packages ? [data, data.packages[""]] : [data];
    if (records.some((entry) => entry.name !== name || entry.version !== version)) {
      throw new Error(
        `Nome ou versão divergente em ${path}. Use npm run version:set -- ${version}.`,
      );
    }
  }
  return version;
}

export async function setVersion(version, root = projectRoot) {
  validateVersion(version);
  // Lê e valida todos os manifestos antes de iniciar qualquer escrita.
  const manifests = await readManifests(root);
  for (const { path, name, data } of manifests) {
    data.name = name;
    data.version = version;
    if (data.packages) Object.assign(data.packages[""], { name, version });
    await writeFile(path, JSON.stringify(data, null, 2) + "\n");
  }
}
