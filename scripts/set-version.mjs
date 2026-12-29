import { setVersion } from "./version-files.mjs";
try {
  const version = process.argv[2];
  await setVersion(version);
  console.log(`Versão ${version} aplicada aos três pacotes e respectivos lockfiles.`);
  console.log("Atualize também o CHANGELOG.md antes do commit de release.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
