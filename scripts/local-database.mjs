import { connectedProfile } from "./local/tunnel.mjs";
let closeTunnel = () => {};
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { root, childEnvironment } from "./local/config.mjs";
import { backendEnvironment } from "./local/runtime.mjs";
try {
  const profile = process.argv[2] || "desenvolvimento";
  const connection = await connectedProfile(profile);
  const config = connection.config;
  closeTunnel = connection.close;
  const cwd = resolve(root, "backend");
  const run = (args, env) =>
    new Promise((resolvePromise, reject) => {
      const child = spawn(process.execPath, args, { cwd, env, stdio: "inherit" });
      child.once("error", reject);
      child.once("exit", (code) =>
        code === 0 ? resolvePromise() : reject(new Error("A operação de banco não foi concluída.")),
      );
    });
  await run(["node_modules/typescript/bin/tsc"], childEnvironment({}));
  await run(["scripts/migrate.mjs"], backendEnvironment(config));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  closeTunnel();
}
