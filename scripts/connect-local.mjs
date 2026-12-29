import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { databaseIdentity } from "../backend/src/shared/environment/environment.ts";
import { readProfile, writeProfile, prepareProfile, validateProfile } from "./local/config.mjs";
const profile = process.argv[2] || "desenvolvimento";
const input = createInterface({ input: stdin, output: stdout });
try {
  await prepareProfile(profile);
  const config = await readProfile(profile);
  const connection = (
    await input.question("Cole aqui, no terminal, a DATABASE_PUBLIC_URL do banco de testes: ")
  ).trim();
  const identity = databaseIdentity(connection);
  Object.assign(config, {
    CONNECTION_MODE: "direct",
    DATABASE_URL: connection,
    DATABASE_EXPECTED_HOST: identity.host,
    DATABASE_EXPECTED_PORT: identity.port,
    DATABASE_EXPECTED_NAME: identity.database,
  });
  await writeProfile(profile, config);
  await validateProfile(profile);
  console.log(`Perfil ${profile} configurado. Execute npm run dev.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  input.close();
}
