import { checkVersions } from "./version-files.mjs";
try {
  console.log(`Sistema Gestor - ALPHA SET: versão ${await checkVersions()} sincronizada.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
