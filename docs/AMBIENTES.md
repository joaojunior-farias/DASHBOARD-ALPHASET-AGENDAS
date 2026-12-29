# Desenvolvimento, homologação e produção

## Responsabilidades

| Ambiente        | Onde roda a aplicação        | Banco                                                            | Branch                                       |
| --------------- | ---------------------------- | ---------------------------------------------------------------- | -------------------------------------------- |
| Desenvolvimento | Node e Next.js no Mac        | PostgreSQL `Postgres-AQ7k` no ambiente Railway `desenvolvimento` | `desenvolvimento`                            |
| Homologação     | Serviços próprios na Railway | PostgreSQL `Postgres-LODb` no ambiente `homologacao`             | `homologacao`                                |
| Produção        | Serviços atuais              | PostgreSQL atual                                                 | `main`, após a integração inicial controlada |

Gestor e agenda são dois acessos do frontend interno. Esporte, Studio e a escolha de área usam o frontend público. Portanto, homologação precisa de três serviços de aplicação (API, interno e público), além do banco. Desenvolvimento precisa somente do banco na nuvem.

## Uso diário

Na raiz do projeto, rode `npm run dev`. Para selecionar: `npm run dev -- --apps gestor,agenda` ou `npm run dev -- --apps site`. Não inicie dois comandos ao mesmo tempo com as mesmas portas. Ctrl+C encerra processos e túnel. Os runtimes do Next recebem cópias das fontes e sincronizam os arquivos salvos automaticamente, com caches separados. Node e npm são os únicos runtimes necessários; o túnel utiliza o cliente SSH do macOS.

A CLI oficial da Railway é uma dependência fixada da raiz. `npm run railway:login` autentica sua conta. O túnel também requer uma chave SSH pública registrada na Railway, cuja chave privada permanece no Mac. Não remova o cadastro sem avaliar as execuções que dependem dele. Os IDs de projeto, ambientes e bancos estão em `ops/railway-environments.json`; não contêm senhas.

`npm run local:preparar` gera os perfis `.local/desenvolvimento.env` e `.local/homologacao.env` somente quando não existem. Tokens, senha master, chave MFA e segredo de sessão são novos por perfil. Credenciais não são impressas nem enviadas ao Git. O túnel informa a conexão ao processo em memória; não é necessário cadastrar uma URL pública do banco. O comando não inicia PostgreSQL no Mac. Apenas os testes automatizados usam um banco efêmero já previsto nas dependências do projeto.

O frontend público recebe apenas o token de leitura, a URL local da API e a identificação do ambiente. O frontend interno recebe seu token privado. Banco, senha master e chaves ficam exclusivamente no backend. Os comandos novos não herdam credenciais de banco ou tokens do shell e não carregam `.env` legados.

## Páginas e textos

- `frontend/src/features/public-site/studio/`: telas de Studio e escolha de área.
- `frontend/src/features/public-site/sports/`: Esporte, calendário, arte e navegação esportiva.
- `frontend/src/features/agenda/`: gestor de eventos e agenda da equipe.
- Textos e mídias cadastrados no banco devem ser alterados no gestor do ambiente escolhido; publicar código não copia conteúdo de banco.

`SITE_PREVIEW_ENABLED=true`, junto de `APP_ENV=development` ou `homologation`, mostra as páginas completas no host público daquele ambiente. `INTEGRATIONS_MODE=mock` retorna seis publicações simuladas de Instagram sem chamar a Meta. Produção recusa essas opções de teste e mantém o comportamento atual de publicação. A prévia interna existente é preservada para compatibilidade.

## Dados e proteção da produção

A cópia é uma operação inicial explícita, nunca parte do deploy ou da inicialização. `npm run local:db:copiar -- desenvolvimento` e `npm run local:db:copiar -- homologacao` abrem túneis privados distintos para origem e destino. A origem usa sessão e transação de leitura. O comando confere identidade física do banco e exige que o destino não tenha tabelas.

As migrações são aplicadas no destino novo, a transferência usa streaming PostgreSQL e cada quantidade de registros é conferida antes do commit. Qualquer falha reverte a transação do destino. Diferenças de versão de migrações ou tabelas desconhecidas interrompem a cópia para revisão. Não há opção de sobrescrever um banco existente nem produção como destino. Não se criam dumps com dados reais no repositório.

Dados de negócio, imagens e vídeos são copiados. Sessões, convites, limites de login, auditoria de segurança e fatores MFA são descartados na cópia para não reutilizar acessos de produção. As credenciais do master são as do ambiente novo. Operadores podem precisar configurar MFA próprio.

Na homologação, clientes, fotógrafos, participantes, perfis e identificadores de operadores têm os campos pessoais mascarados; nomes/localizações de eventos internos são substituídos por descrições de teste; as senhas das contas copiadas são invalidadas. Crie usuários de demonstração novos pelo gestor. Campos de WhatsApp/e-mail/telefone da configuração são esvaziados. As mídias e o conteúdo público dos álbuns continuam presentes; esse mascaramento de campos não equivale a anonimizar pessoas visíveis em fotos e vídeos.

Para atualizar somente o schema de um ambiente de teste existente, use `npm run local:db:migrate -- desenvolvimento` ou `-- homologacao`. O processo aplica somente migrações ainda não registradas. Não usa limpeza, recriação ou restauração automática de tabelas. Mudanças destrutivas de schema exigem uma revisão específica e backup antes de produção.

## Fluxo de código

1. Trabalhe em `desenvolvimento` e teste localmente com `npm run check` e `npm run build`.
2. Faça commit e push nessa branch. Isso não promove dados nem altera a branch atual de produção.
3. Abra um pull request de `desenvolvimento` para `homologacao` e revise os testes.
4. Após o merge, os serviços próprios de homologação devem acompanhar a branch `homologacao`.
5. Teste os três domínios, inclusive com usuários de demonstração.
6. Quando aprovado, abra o pull request para `main`. Após a integração inicial da branch `codex/security-site-agenda`, os serviços de produção devem acompanhar `main`.

O workflow `.github/workflows/validate.yml` executa versões, formatação, tipos, testes e build. Ele não contém credenciais nem copia bancos ou executa deploys por conta própria. O workflow `promotion-policy.yml` valida os dois caminhos de promoção: `desenvolvimento → homologacao` e `homologacao → main`. As proteções das branches exigem PR e checagens aprovadas quando habilitadas no GitHub. A pré-seleção do formulário Compare do GitHub pode continuar apontando para a branch padrão; confira a base antes de abrir o PR.

## Migrações nos deploys

O backend de homologação executa `npm --prefix backend run db:migrate` na etapa **Pre-deploy Command** da Railway. O comando aplica somente migrações pendentes, antes de iniciar a nova versão. Se falhar, o deploy deve ser interrompido. As migrações usam transação e um bloqueio compartilhado para impedir aplicação concorrente.

Em 29/12/2026, as migrações 19 e 20 foram aplicadas em homologação para alinhar seu banco ao código 1.3.0. Os dados existentes foram preservados. A configuração está registrada em `ops/homologacao.plan.json`.

Antes da promoção para `main`, confira separadamente a etapa de migração do backend de produção e o backup correspondente. A correção de homologação não alterou produção nem sua configuração.

## Homologação e Cloudflare

Os serviços e parâmetros estão descritos em `ops/homologacao.plan.json`. Todos os domínios e variáveis pertencem somente a `homologacao`.

- `homolog.alphasetstudio.com.br`: frontend público, com `/esporte` e `/studio`.
- `gestor-homolog.alphasetstudio.com.br`: gestor interno.
- `agenda-homolog.alphasetstudio.com.br`: agenda da equipe, no mesmo serviço interno.

Cadastre o domínio na Railway e use o CNAME e eventuais registros de verificação apresentados por ela. Não invente o destino nem copie o CNAME de produção. No Cloudflare, use inicialmente **Somente DNS** (nuvem cinza), até a Railway confirmar domínio e certificado. Não altere os registros atuais de produção. A tabela de registros gerados, quando disponível, fica em `ops/DNS-HOMOLOGACAO.md`.

Referências oficiais: [ambientes Railway](https://docs.railway.com/environments), [túnel privado da CLI](https://docs.railway.com/cli/connect), [comandos de build Railpack](https://railpack.com/config/environment-variables).

## Integração inicial da produção

O pull request inicial de `codex/security-site-agenda` para `main` alinha a base já existente. A configuração de produção só deve passar para `main` quando ela contiver a versão aprovada; trocar antes pode publicar código antigo. Abrir um PR inicia revisão e testes; o deploy de homologação ocorre após o merge em `homologacao`, e o de produção após o merge em `main`. O banco de produção continua o mesmo; promoção de código não restaura nem substitui dados.
