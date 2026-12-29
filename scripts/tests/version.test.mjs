import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkVersions, setVersion, validateVersion } from "../version-files.mjs";

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "gestor-version-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const folder of ["", "frontend", "backend"]) {
    await mkdir(join(root, folder), { recursive: true });
    const name = "sistema-gestor-alpha-set" + (folder ? `-${folder}` : "");
    const data = { name, version: "1.1.0", dependencies: { example: "2.0.0" } };
    await writeFile(join(root, folder, "package.json"), JSON.stringify(data));
    await writeFile(
      join(root, folder, "package-lock.json"),
      JSON.stringify({
        ...data,
        lockfileVersion: 3,
        packages: {
          "": { ...data },
          "node_modules/example": { version: "2.0.0", integrity: "preserved" },
        },
      }),
    );
  }
  return root;
}

test("release sincroniza os seis manifestos sem alterar dependências", async (t) => {
  const root = await fixture(t);
  await setVersion("1.2.0-beta.1+build.2", root);
  assert.equal(await checkVersions(root), "1.2.0-beta.1+build.2");
  const lock = JSON.parse(await readFile(join(root, "backend/package-lock.json"), "utf8"));
  assert.deepEqual(lock.packages["node_modules/example"], {
    version: "2.0.0",
    integrity: "preserved",
  });
  assert.equal(lock.packages[""].dependencies.example, "2.0.0");
});

test("verificação identifica divergência no lockfile", async (t) => {
  const root = await fixture(t);
  const path = join(root, "frontend/package-lock.json");
  const lock = JSON.parse(await readFile(path, "utf8"));
  lock.packages[""].version = "1.0.0";
  await writeFile(path, JSON.stringify(lock));
  await assert.rejects(checkVersions(root), /divergente/);
});

test("versão inválida não altera nenhum manifesto", async (t) => {
  const root = await fixture(t);
  const path = join(root, "package.json");
  const before = await readFile(path, "utf8");
  for (const invalid of [undefined, "1.1", "01.1.0", "1.1.0-01", "v1.1.0", "1.1.0\n"]) {
    assert.throws(() => validateVersion(invalid), /SemVer/);
    await assert.rejects(setVersion(invalid, root), /SemVer/);
  }
  assert.equal(await readFile(path, "utf8"), before);
});
