import { prepareProfile } from "./local/config.mjs";
try {
  for (const profile of ["desenvolvimento", "homologacao"]) {
    const created = await prepareProfile(profile);
    console.log(`${created ? "Criado" : "Preservado"}: .local/${profile}.env`);
  }
  console.log(
    "O perfil usa túnel privado da Railway. Execute npm run railway:login e depois npm run dev.",
  );
  console.log(
    "As credenciais de acesso ao gestor estão no arquivo do perfil. Nenhum banco local foi instalado ou iniciado.",
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
