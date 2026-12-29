import pg from "../backend/node_modules/pg/lib/index.js";
import { connectedProfile, openTunnel } from "./local/tunnel.mjs";
import { copyDatabase } from "./local/database-copy.mjs";

const profile = process.argv[2];
let sourceTunnel, targetConnection, source, target;
try {
  if (!["desenvolvimento", "homologacao"].includes(profile))
    throw new Error(
      "Escolha desenvolvimento ou homologacao. Produção nunca é um destino permitido.",
    );
  targetConnection = await connectedProfile(profile);
  sourceTunnel = await openTunnel("production");
  source = new pg.Client({
    connectionString: sourceTunnel.connectionString,
    connectionTimeoutMillis: 10000,
    options: "-c default_transaction_read_only=on",
  });
  target = new pg.Client({
    connectionString: targetConnection.config.DATABASE_URL,
    connectionTimeoutMillis: 10000,
  });
  await Promise.all([source.connect(), target.connect()]);
  const counts = await copyDatabase(source, target, {
    mask: profile === "homologacao",
    onTable: (table, count) => console.log(`${table}: ${count} registros conferidos`),
  });
  console.log(
    `Cópia concluída em ${profile}: ${Object.keys(counts).length} tabelas. ${profile === "homologacao" ? "Campos pessoais mascarados." : "Dados de negócio completos."} Sessões, convites e fatores de autenticação não foram reutilizados.`,
  );
} catch (error) {
  console.error(
    error.message.includes("postgres://") || error.message.includes("postgresql://")
      ? "Falha na cópia; confira a conexão do ambiente."
      : error.message,
  );
  process.exitCode = 1;
} finally {
  await Promise.allSettled([source?.end(), target?.end()]);
  sourceTunnel?.close();
  targetConnection?.close();
}
