# Agenda Alpha Set

Um repositório GitHub com duas pastas executáveis de forma independente. Dois deploys do frontend separam o site público do dashboard e da agenda. A API e o banco ficam na rede privada do Railway.

```text
dashboard.alphasetstudio.com.br ─┐
                             ├─ frontend → backend → PostgreSQL
agenda.alphasetstudio.com.br ───┘
```

O dashboard pede usuário e senha antes de mostrar eventos e respostas. A conta master cria usuários do painel. Os fotógrafos criam conta com nome, e-mail e senha após receber um convite individual da conta master. Depois, entram com e-mail e senha. As respostas ficam na conta, inclusive as anteriores quando o cadastro é feito no navegador que ainda tem o convite original salvo.

Em **Clientes**, cadastre o nome e, se desejar, e-mail e telefone. Ao criar ou editar um evento do calendário, digite o nome do cliente para buscar até três sugestões. Quando o cliente ainda não estiver cadastrado, clique em **Cadastrar** no próprio formulário. Na página **Clientes**, use **Editar** para completar ou corrigir nome, e-mail e telefone.

No calendário, **Data de início** e **Data de fim** incluem os dois dias e mostram o evento em todos os dias do intervalo, inclusive quando ele atravessa meses. Marque **Dia inteiro** ou preencha o horário de início e, opcionalmente, o horário de fim.

Ao criar um evento, escolha a repetição semanal para gerar ocorrências em todas as datas do mesmo dia da semana naquele mês, inclusive as anteriores à data selecionada. Cada ocorrência mantém a duração, os horários e o cliente e pode ser editada individualmente.

Em **Gestão da equipe**, use **Encerrar** para fechar as inscrições e manter o card em lilás no dashboard. Em **Montar escala**, selecione uma conta de fotógrafo ou adicione o nome de quem ainda não tem cadastro. Fotógrafos cadastrados recebem a confirmação em **Minhas respostas**. Nomes digitados ficam na escala do dashboard.

Em **Usuários**, a conta master pode resetar senhas de operadores e fotógrafos. Defina `USER_RESET_PASSWORD` no backend com 12 a 256 caracteres. Ao resetar, as sessões anteriores são encerradas e, no próximo login, a pessoa precisa usar a senha temporária e cadastrar uma senha própria.

O **Calendário** do dashboard é a agenda interna de trabalho. A aba **Configurações** permite cadastrar categorias, modalidades, status com cores e tipos de trabalho. Em eventos esportivos, **Salvar e criar card** abre um rascunho na agenda da equipe com os dados do calendário preenchidos. A criação do card mantém o mês aberto do calendário. O card aparece para os fotógrafos após a publicação na agenda da equipe. As modalidades têm busca por digitação, com até três sugestões da categoria selecionada.

A agenda e o painel mostram até nove cards por página e usam cabeçalhos em degradê, sem fotografia. Na virada do dia em **America/Belem**, eventos passados deixam de aparecer no portal da equipe, tanto em **Para responder** quanto em **Minhas respostas**, independentemente da aprovação. Eventos vinculados a um período do calendário permanecem até o último dia. Os registros e respostas são preservados no banco; o servidor também rejeita respostas para eventos passados.

No dashboard, **Cards da equipe** mostra somente cards que ainda não foram concluídos nem encerrados. **Eventos encerrados** reúne os cards encerrados manualmente cuja data ainda não passou. Depois do último dia, o card sai dessa guia e aparece em **Eventos concluídos**, com o status **Concluído**. A opção **Concluído** em **Eventos por status** abre a mesma lista. Todas as guias mostram até nove cards por página. No calendário, o status efetivo dos eventos passados também é Concluído e eles continuam em cinza. A conclusão é calculada pela data em America/Belem e acompanha a virada do dia com a página aberta, sem depender de uma tarefa agendada.

Ao abrir um evento do calendário, **Excluir evento** pede confirmação. A exclusão remove aquela ocorrência e, se houver, o card vinculado, suas respostas e sua escala, em uma única transação. As outras ocorrências semanais e o cadastro do cliente são preservados.

## Público dos eventos e contas

Ao clicar em **Publicar**, escolha **Equipe padrão** ou **Escolher fotógrafos**. A equipe padrão inclui as contas atuais e futuras que não estejam restritas. Na seleção individual, use **Marcar todos**, **Desmarcar todos** ou marque os nomes desejados. Apenas as pessoas selecionadas conseguem ler ou responder ao evento. **Quem pode ver** permite ajustar o público depois, inclusive retirando o acesso de quem já respondeu; a resposta anterior é preservada para o administrador. Mudanças concorrentes do público exigem reabrir a seleção.

Em **Usuários**, a conta master pode abrir **Visibilidade** de um fotógrafo e marcar **Mostrar somente eventos em que eu selecionar esta pessoa**. Esse fotógrafo fica fora das publicações gerais, inclusive das que já existiam, até ser selecionado explicitamente em um evento. A montagem manual da escala também concede acesso ao fotógrafo escalado. A escolha do público não aprova a participação automaticamente.

A conta master também pode **Excluir usuário**, com confirmação, tanto para operadores do dashboard quanto para fotógrafos. As sessões são revogadas e o histórico anterior de participação permanece. A conta master, configurada por variáveis de ambiente, não pode ser excluída pela tela.

Esta evolução inclui a migração **012_event_audience.sql**. Execute `npm run db:migrate` no backend antes de iniciar a versão nova; no Railway, o comando de pré-deploy já documentado aplica essa migração. Não é necessário cadastrar novamente os usuários ou eventos existentes: o público inicial é Equipe padrão e nenhuma conta nasce restrita.

Rascunhos aparecem no dashboard. Ao publicar, o evento entra na lista de quem ainda precisa responder. Despublicar encerra as inscrições e mantém o evento no histórico de quem já respondeu. As respostas podem ser alteradas enquanto o evento estiver publicado.

## Configurar no Railway

No mesmo projeto e ambiente do Railway, conecte os serviços de código ao mesmo repositório do GitHub. A tabela abaixo configura o frontend interno e o backend; a seção **Publicação com dois frontends** acrescenta o frontend público. O serviço da captura pode servir de frontend. Em **Settings → Root Directory**, defina a pasta que cada serviço executa. [Guia de monorepos do Railway](https://docs.railway.com/deployments/monorepo)

| Serviço  | Root Directory | Build           | Start       | Pre-deploy           |
| -------- | -------------- | --------------- | ----------- | -------------------- |
| frontend | `/frontend`    | `npm run build` | `npm start` | —                    |
| backend  | `/backend`     | `npm run build` | `npm start` | `npm run db:migrate` |

Adicione ou selecione o serviço PostgreSQL no mesmo ambiente. A tabela de migrações existente é compatível com a versão anterior. Use o mesmo PostgreSQL se estiver fazendo a transição de um ambiente com dados. [PostgreSQL no Railway](https://docs.railway.com/databases/postgresql) · [Comando de pré-deploy](https://docs.railway.com/deployments/pre-deploy-command)

Configure as variáveis na aba **Variables** de cada serviço. Os exemplos abaixo usam os nomes de serviços `backend` e `Postgres`. Troque esses nomes nas referências se seus serviços tiverem outros rótulos.

| Variável            | frontend                                                       | backend                                           |
| ------------------- | -------------------------------------------------------------- | ------------------------------------------------- |
| `DASHBOARD_URL`     | `https://dashboard.alphasetstudio.com.br`                      | `https://dashboard.alphasetstudio.com.br`         |
| `AGENDA_URL`        | `https://agenda.alphasetstudio.com.br`                         | `https://agenda.alphasetstudio.com.br`            |
| `BACKEND_URL`       | `http://${{backend.RAILWAY_PRIVATE_DOMAIN}}:${{backend.PORT}}` | —                                                 |
| `PORT`              | Porta injetada pelo Railway                                    | `3001`                                            |
| `API_SERVICE_TOKEN` | `${{backend.API_SERVICE_TOKEN}}`                               | Novo token com 64 caracteres hexadecimais         |
| `DATABASE_URL`      | —                                                              | `${{Postgres.DATABASE_URL}}`                      |
| `ADMIN_USERNAME`    | —                                                              | Nome da conta master. O padrão é `AlphaSetStudio` |
| `ADMIN_PASSWORD`    | —                                                              | Senha da conta master, de 12 a 256 caracteres     |
| `SESSION_SECRET`    | —                                                              | Segredo de sessão com pelo menos 32 caracteres    |

Para gerar o token de serviço ou o segredo de sessão, rode o comando abaixo separadamente para cada valor. Guarde os valores na aba Variables.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

No serviço **frontend**, vá em **Settings → Public Networking → Custom Domain**. Cadastre `dashboard.alphasetstudio.com.br` e `agenda.alphasetstudio.com.br`, depois adicione na Cloudflare os registros DNS que o Railway indicar para cada domínio. Use apenas o endereço privado do Railway para o backend. [Domínios no Railway](https://docs.railway.com/networking/domains/working-with-domains)

Para testar sem mudar o deploy que usa a raiz antiga, faça o primeiro deploy da separação em uma branch e um ambiente de teste. Nesse ambiente, use os endereços de teste da equipe nas variáveis dos dois serviços e um PostgreSQL separado. Quando for trocar o serviço de produção, a mudança do **Root Directory** deve acompanhar a versão do repositório com as duas pastas.

## Rodar no Cursor

Para validar as regras de data e histórico, execute `npm test` em `frontend/`. Em `backend/`, `npm test` compila o servidor e testa o ciclo dos eventos com um PostgreSQL temporário isolado; é necessário permitir a abertura de uma porta local. Os testes não usam o banco configurado no `.env`.

Abra a raiz que contém `frontend/` e `backend/`. Use Node.js 22.13 ou posterior. Os arquivos locais `frontend/.env` e `backend/.env` são ignorados pelo Git. Para entrar localmente, use `AlphaSetStudio` e a senha de teste `ADMIN_PASSWORD` do backend. Os arquivos `.env.example` servem de referência para preencher as variáveis no Railway.

Terminal 1, PostgreSQL de teste

```sh
cd backend
npm ci
npm run db:local
```

Terminal 2, API

```sh
cd backend
npm run db:migrate
npm run build
npm run dev
```

Terminal 3, telas

```sh
cd frontend
npm ci
npm run dev
```

Abra o painel em http://localhost:3000 e a agenda dos fotógrafos em http://127.0.0.1:3000. O frontend acessa internamente a API em http://127.0.0.1:3001. Ao editar o backend, rode `npm run build` de novo para que o processo em modo de desenvolvimento recarregue o JavaScript. Se você usa outro PostgreSQL local, ajuste o `DATABASE_URL` no backend e inicie esse banco em vez de executar `npm run db:local`.

## Site público da empresa

O deploy público do frontend atende **alphasetstudio.com.br**, com as páginas **Início**, **/esporte** e **/studio**. A página inicial é uma tela de escolha entre Alpha Set Esporte e Alpha Set Studio, com o título e a apresentação configurados no painel. Ela não exibe galerias: os dois acessos levam a **/esporte** e **/studio**, respectivamente. As páginas completas de cada área, preservadas nas prévias internas, mantêm apresentação, contatos e galerias com busca, filtros e até nove cards por página. A área do dashboard continua protegida nos domínios privados.

Durante a construção, **/esporte** e **/studio** mostram somente o título de cada área, aviso de site em construção e WhatsApp. O cabeçalho mantém a marca, sem menus ou galerias. A página inicial continua oferecendo a escolha entre as duas áreas.

As páginas completas ficam preservadas em **/site/previa/esporte** e **/site/previa/studio**, exclusivamente no domínio do dashboard, com login e permissão de administração do site. Os botões **Prévia Esporte** e **Prévia Studio** em **Gestor do site → Prévias do site** abrem esses links. As galerias reais exibidas ali são apenas as publicadas. As prévias não são indexáveis e não ficam disponíveis no domínio público ou na agenda da equipe.

O favicon usa somente o símbolo laranja da marca, com SVG escalável, PNGs de 16, 32 e 48 pixels, ICO com essas resoluções e ícone Apple de 180 pixels. A configuração no layout é compartilhada pelo site público, dashboard e agenda.

No dashboard, **Gestor do site** reúne **Prévias do site**, **Gestão do Esporte** (`/site/esporte`) e **Gestão do Studio** (`/site/studio`). A tela de prévias contém somente os dois acessos e **Site oficial**. Cada gestão filtra as galerias e configurações da sua área:

- **Galerias e eventos → Nova galeria:** a área já fica definida pela gestão aberta; informe o título, data, cidade, categoria e o link HTTPS do evento. O card leva o visitante diretamente ao álbum na plataforma externa, em outra aba.
- **Buscar título e capa pelo link:** tenta obter metadados públicos de links Banlek/Fotop, incluindo o domínio esportivo da Alpha Set. A plataforma pode não disponibilizar uma capa, retornar uma imagem geral ou bloquear a consulta; confira a prévia antes de publicar. Não existe sincronização automática das lojas.
- **Enviar imagem:** permite JPG, PNG ou WebP de até 20 MB. O navegador otimiza a capa para até 1600 pixels, preservando toda a arte; o servidor aceita até 2 MB após a otimização. Essas capas ficam no PostgreSQL, portanto persistem nos deploys do Railway sem depender do disco temporário. As fotografias dos álbuns continuam nas plataformas de origem.
- **Publicar no site:** libera a galeria para todos os visitantes. Desmarque para manter um rascunho. **Destacar** prioriza o card; depois vale a ordem numérica e, nos empates, a data mais recente. A mesma paginação de nove cards vale para a gestão.
- **Apresentação e links:** configura textos e links da área. No Esporte, mantém o destino opcional de **Arte Eu Vou**. O acesso ao calendário usa uma página interna da prévia. WhatsApp específico vazio usa o número principal; preenchido deve conter DDI e DDD, apenas dígitos. Links precisam usar HTTPS. Salvar uma área preserva as configurações da outra e exige a versão atual.
- **Fotos de trabalhos (Esporte):** mantém o cadastro de imagens da apresentação dos trabalhos. O banner promocional e seu editor foram retirados da prévia. As imagens enviadas ficam no PostgreSQL e continuam restritas à prévia quando não são usadas por uma galeria publicada.
- **Instagram (Esporte):** permite cadastrar posts ou Reels manualmente e apresenta o estado da conexão automática. Quando conectada, a API oficial tem prioridade; sem conexão, usa os itens cadastrados. Sem nenhum deles, exibe exemplos identificados como ilustrativos.

As galerias públicas são independentes da agenda e do calendário internos. Publicar um card para a equipe não publica dados no site. Concluir um trabalho interno não retira sua galeria de vendas; ela permanece até você despublicar ou excluir do site. A exclusão da vitrine não apaga o álbum externo nem o trabalho interno. Nenhum evento fictício é incluído no banco. A prévia esportiva tem uma opção para 12 exemplos locais: começa com seis cards e permite **Mais eventos** e **Menos eventos**. Eles não levam a álbuns reais. O novo layout se baseia na estrutura de referência do Vero Foco, com implementação e textos Alpha, imagens existentes do projeto e cores da marca. Não inclui compartilhamento, equipe de fotógrafos nem mapa. O formulário prepara o WhatsApp com nome, assunto e mensagem; o visitante conclui o envio no aplicativo.

A integração automática usa somente variáveis privadas do **backend**: `INSTAGRAM_ACCOUNT_ID`, `INSTAGRAM_ACCESS_TOKEN`, `INSTAGRAM_API_VERSION` (padrão `v27.0`) e `INSTAGRAM_LOGIN_MODE` (padrão `unified`). Novos apps da Meta usam [Instagram API with Unified Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started), com chamadas somente de leitura em `graph.facebook.com/<versão>/<ID da conta>/media` e `/collaborative_media`. A segunda consulta inclui publicações de outros autores nas quais a Alpha aceitou ser colaboradora, com a mesma permissão `instagram_basic`. Para autorizações antigas do Instagram Login, configure `INSTAGRAM_LOGIN_MODE=instagram`, que usa `graph.instagram.com`. Os hosts são fixos; valores diferentes desses dois modos são rejeitados. O cache é separado por modo, conta e autorização.

No painel da Meta, crie a configuração de Login Unificado e confira as permissões antes de autorizar. O modelo permite remover anúncios, publicação e comentários, mas mantém obrigatórias `instagram_basic` e `instagram_manage_messages`. O sistema consulta exclusivamente publicações; não consulta nem responde mensagens. A inclusão da conta como Testador do Instagram exige aceitar o convite na própria conta. O token de teste pode ser gerado na seção correspondente do painel da Meta; cadastre o token e o ID da **conta do Instagram**, não o ID do aplicativo ou da configuração, nas variáveis do backend na Railway. Para um fluxo de conexão para terceiros, ainda é necessário implementar callback OAuth com validação de estado e armazenamento seguro da autorização. Não há callback OAuth disponível nesta versão, e nenhum URL de retorno deve ser cadastrado para uma rota inexistente.

Nunca use `NEXT_PUBLIC` nem salve tokens no gestor. O adaptador consulta até 12 posts próprios e 12 colaborações em paralelo, une os resultados sem duplicar IDs, ordena pela data efetiva e só então mantém os 12 mais recentes. A ordem é cronológica e não replica a posição dos posts fixados na grade do Instagram. O carrossel mostra o autor original e identifica as colaborações com a Alpha. Falha em uma das consultas gera estado de conexão parcial no gestor, sem anunciar o conjunto incompleto como as últimas publicações. O modo antigo Instagram Login consulta somente posts próprios. Usa thumbnails para vídeos, timeout de 4 segundos por consulta e cache de cinco minutos; erros preservam a última resposta disponível por um curto intervalo. A validade depende do tipo de token emitido pela Meta; confira a validade exibida no fluxo escolhido. A configuração de login não concede acesso por si só: a conta precisa aprovar as permissões e a conexão precisa ser validada antes de ser considerada ativa.

### Publicação com dois frontends

O frontend agora tem dois papéis exclusivos, definidos por `FRONTEND_MODE`. `internal` atende somente os domínios do dashboard e da agenda. `public` atende somente `SITE_URL` e seu alias `www`. O valor padrão é `internal`, para preservar o deploy existente. Alterar o cabeçalho Host ou encaminhar x-forwarded-host não transforma um frontend público em interno.

Use **quatro serviços no mesmo projeto e ambiente do Railway**:

| Serviço                    | Root Directory  | Build           | Start       | Pré-deploy           |
| -------------------------- | --------------- | --------------- | ----------- | -------------------- |
| DASHBOARD-ALPHASET-AGENDAS | `/frontend`     | `npm run build` | `npm start` | —                    |
| frontend-site              | `/frontend`     | `npm run build` | `npm start` | —                    |
| backend                    | `/backend`      | `npm run build` | `npm start` | `npm run db:migrate` |
| Postgres                   | banco existente | —               | —           | —                    |

Os serviços de código usam o mesmo repositório. O backend e o Postgres permanecem sem domínio público ou TCP Proxy. Os endpoints `/health` permitem a checagem de saúde sem expor dados ou credenciais.

| Variável                                                  | Frontend interno                                               | Frontend público                | Backend                                                     |
| --------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------- | ----------------------------------------------------------- |
| `FRONTEND_MODE`                                           | `internal`                                                     | `public`                        | —                                                           |
| `DASHBOARD_URL`                                           | `https://dashboard.alphasetstudio.com.br`                      | —                               | mesmo valor                                                 |
| `AGENDA_URL`                                              | `https://agenda.alphasetstudio.com.br`                         | —                               | mesmo valor                                                 |
| `SITE_URL`                                                | —                                                              | `https://alphasetstudio.com.br` | mesmo valor                                                 |
| `BACKEND_URL`                                             | `http://${{backend.RAILWAY_PRIVATE_DOMAIN}}:${{backend.PORT}}` | mesma referência                | —                                                           |
| `API_SERVICE_TOKEN`                                       | `${{backend.API_SERVICE_TOKEN}}`                               | **ausente**                     | token atual de 64 caracteres hexadecimais                   |
| `API_PUBLIC_TOKEN`                                        | —                                                              | `${{backend.API_PUBLIC_TOKEN}}` | token diferente do interno, 64 caracteres hexadecimais      |
| `MFA_ENCRYPTION_KEY`                                      | —                                                              | **ausente**                     | chave aleatória independente com 64 caracteres hexadecimais |
| `SESSION_SECRET`                                          | —                                                              | **ausente**                     | segredo atual de pelo menos 32 caracteres                   |
| `DATABASE_URL`                                            | —                                                              | **ausente**                     | referência privada do Postgres existente                    |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `USER_RESET_PASSWORD` | —                                                              | **ausentes**                    | manter os valores atuais                                    |

O frontend público recusa a configuração se receber o token interno, DATABASE_URL ou SESSION_SECRET. O backend aceita seu token de leitura **somente** em GET `/api/site` e `/api/site/imagem`, com o host público validado. O token não autoriza login, equipe, clientes, rascunhos ou gravações. Nunca use o prefixo NEXT_PUBLIC para segredos.

Gere separadamente os valores de `API_PUBLIC_TOKEN` e `MFA_ENCRYPTION_KEY` com o comando de geração de segredos acima. Não altere nem perca a chave de criptografia depois de vincular os autenticadores: ela é necessária para ler os fatores já cadastrados e deve acompanhar o backup dos dados em um cofre de segredos.

### Segurança do acesso

A migração **014_security_boundaries.sql** adiciona sessões revogáveis, limites de autenticação compartilhados em PostgreSQL, convites individuais, permissões por módulo, fatores de autenticação e auditoria. Ela invalida os cookies administrativos antigos e os convites coletivos de cadastro. Os eventos, usuários, fotógrafos e históricos existentes são preservados. Os operadores atuais conservam Agenda e Clientes; somente a conta master administra o site até conceder a permissão correspondente em **Usuários → Permissões**.

- **Cadastro de fotógrafos:** em Usuários, a conta master usa **Convidar fotógrafo**. O link fica vinculado ao e-mail, expira em 48 horas e permite um cadastro. Pode já definir a visibilidade restrita. O antigo Link da agenda continua sendo apenas o endereço para acessar a agenda; não autoriza novos cadastros. Confira as contas existentes, pois quem se cadastrou antes desta atualização permanece registrado.
- **Dashboard:** após a senha, todos os administradores confirmam um segundo fator. No primeiro login, a própria pessoa adiciona a chave ao seu aplicativo autenticador, guarda os oito códigos de recuperação e confirma o código de seis dígitos. Sem confirmação não é criada uma sessão administrativa. A chave do autenticador fica criptografada com AES-256-GCM; códigos de recuperação são armazenados apenas como hash e são de uso único. Códigos TOTP já utilizados são rejeitados.
- **Sessões:** duram no máximo oito horas e expiram após 30 minutos sem requisições autenticadas. Sair revoga o token no servidor. Senhas redefinidas e contas removidas perdem acesso. Permissões são relidas no servidor e suas mudanças têm efeito imediato.
- **Limites de login:** oito verificações por identidade a cada janela de 15 minutos, mais um limite de origem. Os contadores são atômicos e persistem entre reinícios e réplicas. A identificação de IP usa o último endereço de x-forwarded-for recebido pelo frontend atrás do proxy; a limitação por conta permanece ativa independentemente desse cabeçalho.
- **Atividades:** a conta master consulta as últimas 100 atividades em **Segurança**. O registro guarda ação, conta, identificador do destino e data, sem senhas, chaves, tokens ou códigos. As requisições de escrita validam a origem exata e o formato JSON.
- **Navegador:** CSP com nonce por requisição, bloqueio de incorporação em iframe, nosniff, política de referência e HSTS em HTTPS. Os domínios internos continuam sem indexação e sem cache compartilhado.

### Administradores com acesso independente

Em **Usuários → Criar usuário**, a opção **Administrador completo** concede acesso a todas as áreas do dashboard, incluindo gestão de usuários, permissões e Segurança. Também é possível conceder ou retirar essa administração em **Permissões** de uma conta existente. Contas comuns continuam iniciando com Agenda e Clientes; a conta master configurada no servidor permanece protegida contra exclusão pela tela.

Cada conta tem senha, sessões, autenticador e códigos de recuperação próprios. O primeiro login de uma conta nova exige cadastrar seu autenticador e confirmar um código; criar ou promover uma conta não reutiliza o fator da conta master. As alterações de permissão são relidas no servidor e têm efeito sobre sessões existentes.

A migração **015_full_administrators.sql** amplia a lista de permissões aceitas. Ela não promove contas automaticamente, não altera senhas nem autenticadores e preserva os cadastros existentes.

### Sequência de implantação e retorno

1. **Teste:** use uma branch e um ambiente de homologação com Postgres separado e segredos próprios. Configure as três origens de teste; nunca copie o banco ou os segredos de produção para o teste local.
2. **Backup:** antes de aplicar migrações em produção, crie um backup do Postgres no Railway e aguarde o estado concluído. Mantenha também uma cópia lógica externa protegida e teste a restauração em um banco separado. Ative backups diários; o backup do banco não substitui a guarda das chaves de criptografia e das variáveis.
3. **Variáveis:** configure os novos segredos no backend antes de publicar a versão nova. Prepare o frontend público com somente seu token de leitura e o interno com `FRONTEND_MODE=internal`. Preserve os domínios atuais do dashboard e da agenda.
4. **Banco e backend:** o pré-deploy aplica as migrações pendentes, incluindo **013** e **014**, em transação. Aguarde o backend ficar saudável; depois publique os frontends da mesma versão. Não publique este backend sem as variáveis novas: ele falha na inicialização para impedir uma configuração insegura.
5. **Validação:** entre no dashboard, vincule seu autenticador e guarde os códigos de recuperação. Confira agenda, calendário, usuários, publicação e leitura do site. Confirme que um visitante não acessa APIs privadas e que o token público não consegue escrever.
6. **Domínio:** só depois de validar a homologação e o backend novo, remova `alphasetstudio.com.br` do serviço antigo e associe ao frontend-site. Aponte os registros DNS para os valores indicados pelo Railway e aguarde HTTPS válido. Preserve `esporte.alphasetstudio.com.br`, que continua na Banlek. O serviço antigo deve ser mantido disponível para retorno até a validação final.
7. **Retorno:** se a migração falhar, a transação é revertida e a versão nova não deve ser promovida. Se apenas o site falhar, volte seu domínio ao serviço anterior. Evite devolver autenticação ao backend antigo: a atualização corrige falhas de acesso e exige sessões novas. Uma restauração do banco precisa considerar os dados criados depois do backup e ser testada antes em banco separado.

Para desenvolvimento local, use por exemplo dashboard `http://localhost:3000`, agenda `http://127.0.0.1:3000` e site `http://localhost:3002`. Inicie uma instância do frontend com cada arquivo de exemplo: o interno em 3000 e o público em 3002. O site público não recebe as variáveis privadas. Os testes `npm test` em backend e frontend cobrem as fronteiras de acesso, convites, permissões, revogação e autenticação em duas etapas com banco temporário isolado.

### Nova prévia esportiva e calendário mensal

A prévia em `/site/previa/esporte` tem composição própria da Alpha: destaques horizontais de eventos, quatro cards de acesso (**Suas fotos**, **Calendário de eventos**, **Arte Eu Vou**, **Fale conosco**), galerias, apresentação de trabalhos, Instagram e contato. O banner promocional anterior, sua animação e o bloco “Seu momento em foco” foram removidos. A apresentação de trabalhos continua, sem um card de acesso dedicado no topo.

O calendário está em `/site/previa/esporte/calendario`, protegido pelas mesmas verificações de domínio, sessão e permissão de site, sem indexação. Tem navegação de mês anterior/próximo, estado vazio e cards com capa, nome, modalidade, data, concentração, largada, local, cidade e percursos. A inscrição abre uma mensagem pronta no WhatsApp; não há cobrança ou cadastro de participante nesta etapa. Os exemplos são identificados e sua mensagem informa que é um teste da prévia.

Por orientação do usuário, esta etapa prioriza aparência e navegação. O cadastro e a exclusão de eventos do calendário ficam para uma etapa posterior. Os quatro eventos ilustrativos são gerados apenas na prévia, sem gravação no banco e sem relação com a agenda interna. O componente está preparado para receber eventos publicados quando o cadastro for implementado. Os destaques selecionam até quatro próximos eventos, com base na data de Belém, priorizando naturalmente os que acontecem nesta semana; exibem dois por vez no desktop e no celular, com navegação, pausa e respeito à redução de movimento. As páginas públicas seguem em construção.

A prévia usa cards compactos em duas colunas também nas galerias e no calendário mobile. As entradas ao rolar respeitam a preferência de movimento reduzido, e os botões têm retorno visual ao passar o mouse ou tocar. O bloco Nosso Olhar aceita até 15 itens ordenados: fotos ou links HTTPS diretos MP4/WebM (vídeos verticais com controles, sem reprodução automática com áudio). Sem cadastro, mostra uma sequência ilustrativa com imagens já disponíveis, sem gravar novos registros. O upload existente continua aceitando apenas imagens; armazenamento de vídeos e a ampliação do gestor ficam para outra etapa.

### Gestão do site esportivo: calendário, destaques e Eu Vou

A Gestão do Esporte (`/site/esporte`) separa **Calendário de eventos**, **Eventos em destaque**, **Álbuns de fotos**, **Arte Eu Vou**, apresentação, trabalhos e Instagram. A Gestão do Studio mantém seus próprios trabalhos e configurações. O calendário do site não cria cards de equipe nem ocorrências no calendário de trabalho.

A migração aditiva `016_sports_site_calendar.sql` cria a tabela de eventos do site. O formulário permite criar, editar e excluir capa, nome, data, modalidade, concentração, largada, local, cidade, percursos e WhatsApp do organizador. A inscrição apenas abre uma mensagem no WhatsApp específico do evento. Rascunhos ficam fora da prévia. As alterações validam sessão, permissão, origem e versão; a exclusão retira também o vínculo do Eu Vou e dos destaques, preservando os álbuns e a agenda interna.

Os quatro destaques usam primeiro as escolhas manuais e completam as vagas com os próximos eventos publicados, inclusive em outros meses. Eventos passados e rascunhos não entram. O servidor limita quatro escolhas manuais ativas sob bloqueio transacional. Sem eventos cadastrados, a prévia mostra o estado vazio; os antigos exemplos de corridas não são persistidos. Em Álbuns de fotos, o link da Banlek/Fotop consulta título e capa; quando a plataforma não disponibiliza os dados, o cadastro manual e o envio de imagem continuam disponíveis. Um controle nesta aba ativa ou retira os álbuns ilustrativos da prévia.

O Eu Vou interno fica em `/site/previa/esporte/eu-vou`, protegido por domínio, sessão e permissão de site. Habilite um evento publicado e use o modelo Alpha ou envie molduras PNG com a área da foto transparente: **1080 × 1920** para Stories e **1080 × 1350** para Feed, até 2 MB após otimização. As molduras ficam no banco como os demais arquivos do site e permanecem privadas nesta etapa. A foto do atleta aceita JPG/PNG/WebP até 15 MB e 50 megapixels. Zoom, rotação, posição, arraste e gesto de pinça são locais; a exportação PNG não faz upload da foto ou da montagem. Sem evento habilitado, há um estado vazio. O site público permanece em construção até uma publicação futura autorizada.

### Monitoramento do servidor (Railway)

A página `/monitoramento-servidor` e a API interna `/api/monitoramento` exigem sessão do dashboard com permissão administrativa. O site público e o portal da agenda não têm acesso. Os grupos do menu lateral podem ser recolhidos; a preferência fica neste navegador e o grupo da página atual abre ao navegar.

Configure somente no **backend** as variáveis `RAILWAY_MONITOR_API_TOKEN`, `RAILWAY_MONITOR_WORKSPACE_ID` e `RAILWAY_MONITOR_PROJECT_ID`. Use um token da Railway limitado ao workspace autorizado; a plataforma dá a esse token poderes administrativos, embora o código execute apenas consultas. Nunca use `NEXT_PUBLIC_*`, salve no repositório ou envie o token para o navegador. Para revogar a integração, remova o token em Railway → Account Settings → Tokens e retire a variável do backend.

O painel consulta a API oficial a cada cinco minutos, com cache compartilhado no backend, e mostra consumo e previsão do ciclo, alerta nativo, projetos, recursos e 14 dias de histórico. A visualização semanal compara blocos consecutivos de sete dias. Os dias seguem o fuso de Belém e o dia atual é parcial. Em falhas, preserva a última consulta válida com aviso e tenta novamente após um minuto; sem dados válidos mostra indisponibilidade.

As estimativas de infraestrutura seguem as medições e tarifas do [CLI oficial da Railway](https://github.com/railwayapp/cli/blob/master/src/commands/usage.rs): CPU, memória, tráfego de saída, volumes e backups. Outros produtos, créditos e ajustes de cobrança podem gerar diferenças. O valor incluído no plano não é um limite técnico nem um bloqueio. O alerta por e-mail de US$ 15 é configurado separadamente em Railway → Usage → Set limits → Compute soft limit; ele continua funcionando independentemente deste dashboard e não interrompe os serviços.
