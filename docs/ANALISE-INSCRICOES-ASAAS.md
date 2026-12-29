# Inscrições de corridas e Asaas — análise de viabilidade

Consulta realizada em **29/12/2026**. Proposta para decisão de produto; **nenhuma integração financeira foi implementada**. As sugestões abaixo ainda precisam virar especificação aprovada.

## 1. Conclusão para a Alpha Set

O modelo é viável: atleta compra a inscrição, organizador acompanha sua corrida e a Alpha administra organizadores, comissões e pagamentos. O Asaas oferece cobrança Pix/cartão, divisão automática de recebimentos e transferências. A plataforma precisa controlar inscrições, lotes, vagas, permissões e conciliação.

A proposta comercial é **R$ 50 para o organizador + R$ 5 da plataforma = R$ 55 pagos pelo atleta**. Os R$ 5 precisam financiar processamento, eventual antecipação, notificações, saques cobrados, estrutura e tributos. Portanto, são receita bruta da plataforma, e não lucro garantido.

Três condições precisam ser resolvidas antes de anunciar esse preço como universal:

1. **Split é calculado depois das tarifas.** Um split fixo de R$ 5 para a Alpha não preserva sozinho os R$ 50 do organizador. É necessário desenhar e homologar como a plataforma absorverá os custos.
2. **Cartão em até dois dias úteis depende de antecipação elegível**, análise, limite e condições comerciais. O simulador também alerta sobre serviço prestado/produto entregue. Isso exige confirmação específica para inscrições vendidas antes da corrida.
3. **As condições da conta atual não são automaticamente as das futuras subcontas.** É preciso contrato para a operação com organizadores, incluindo tarifas, antecipação e saques.

Fontes: [split](https://docs.asaas.com/docs/split-de-pagamentos), [antecipação](https://docs.asaas.com/docs/antecipacoes), [simulador da conta — acesso autenticado](https://www.asaas.com/paymentSimulator/index).

## 2. O que foi verificado

Foram consultadas a documentação oficial, a conta autenticada de produção, seu simulador e o painel sandbox, somente para leitura e simulação. Não foram criadas chaves, subcontas, clientes, cobranças, webhooks ou transferências. Não foram ativados BaaS, split, antecipação ou dispositivos confiáveis.

O sandbox estava acessível e apresentava a jornada inicial de configuração. Sua tabela tinha condições diferentes da produção. Não houve teste transacional da API nem comprovação de split funcionando; isso pertence à futura prova de conceito. Os ambientes têm contas, dados e credenciais independentes. [Comece por aqui](https://docs.asaas.com/reference/comece-por-aqui).

### Condições exibidas na conta atual

| Item                                   | Valor observado                                                                                |
| -------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Pix dinâmico recebido                  | R$ 0,24 por cobrança                                                                           |
| Cartão online à vista                  | 2,99% + R$ 0,00, confirmado pelo simulador                                                     |
| Cartão em 2–6 / 7–12 / 13–21 parcelas  | 3,49% / 3,99% / 4,29% exibidos no painel                                                       |
| Antecipação avulsa à vista e parcelada | 1,1% ao mês                                                                                    |
| Recebimento normal do cartão           | 32 dias                                                                                        |
| Pix de saída                           | Gratuito, ilimitado, na condição exibida                                                       |
| Transferência bancária                 | Gratuita para conta principal; painel mostra R$ 0,50 para terceiros e valores abaixo de R$ 250 |
| WhatsApp de cobrança                   | R$ 0,55 por mensagem entregue                                                                  |
| E-mail/SMS de cobrança                 | R$ 0,99 por cobrança paga                                                                      |
| API e integrações                      | Gratuito                                                                                       |
| Subcontas                              | R$ 12,90; confirmar incidência e periodicidade contratual                                      |

Fonte: [Taxas e prazos da conta — requer login](https://www.asaas.com/fees/index). Valores observados, sujeitos às condições dessa conta e a mudanças. Não extrapolar a gratuidade de Pix de saída para Pix de cobrança, nem para outros titulares.

### Referência pública para novos contratos

A oferta pública consultada informa Pix de **R$ 1,99**, com promoção de R$ 0,99 nos três primeiros meses, e cartão à vista de **2,99% + R$ 0,49**, com promoção de 1,99% + R$ 0,49. Isso diverge das condições particulares acima. Usar a tarifa efetiva de cada conta/subconta e sua validade, não a promoção para sustentar a margem permanente. [Oferta pública do Asaas](https://www.asaas.com/link-pagamento).

O sandbox exibia cartão promocional de 1,99% + R$ 0,49 e antecipação de 1,25% ao mês à vista / 1,7% parcelada. Esses valores de teste não são uma proposta comercial de produção.

## 3. Quanto sobra dos R$ 5

Os exemplos pressupõem que a Alpha consiga preservar a parte do organizador e absorver o custo. Ainda não representam uma configuração de split homologada.

### Inscrição de R$ 50, venda de R$ 55

| Cenário                                   |        Custo financeiro | Organizador |  Sobra da taxa da Alpha |
| ----------------------------------------- | ----------------------: | ----------: | ----------------------: |
| Pix nas condições atuais                  |                 R$ 0,24 |    R$ 50,00 |                 R$ 4,76 |
| Cartão à vista atual, sem antecipar       |                 R$ 1,64 |    R$ 50,00 |                 R$ 3,36 |
| Cartão atual, com antecipação simulada    |                 R$ 2,31 |    R$ 50,00 |                 R$ 2,69 |
| Pix pela referência pública, sem promoção |                 R$ 1,99 |    R$ 50,00 |                 R$ 3,01 |
| Cartão público, sem antecipar             | aproximadamente R$ 2,13 |    R$ 50,00 | aproximadamente R$ 2,87 |

O simulador real apresentou **R$ 53,36 sem antecipação** e **R$ 52,69 com antecipação** para R$ 55 no crédito em uma parcela. É uma simulação na data da consulta, sujeita à análise; não é aprovação nem garantia para corridas futuras. [Simulador](https://www.asaas.com/paymentSimulator/index).

Todas as sobras acima são **antes** de notificações, saques cobrados, tributos, infraestrutura, atendimento, estornos, chargebacks e rateio de subcontas. Não somar uma segunda vez a tarifa do cartão ao cenário antecipado: os R$ 2,31 já são a diferença entre R$ 55 e R$ 52,69.

### A taxa fixa perde margem conforme a inscrição sobe

Cálculo ilustrativo com a referência pública de cartão à vista, sem antecipação: `custo = total × 2,99% + R$ 0,49`.

| Base do organizador | Total do atleta | Custo aproximado | Sobra dos R$ 5 |
| ------------------- | --------------: | ---------------: | -------------: |
| R$ 50               |           R$ 55 |          R$ 2,13 |        R$ 2,87 |
| R$ 100              |          R$ 105 |          R$ 3,63 |        R$ 1,37 |
| R$ 150              |          R$ 155 |          R$ 5,12 |   **−R$ 0,12** |
| R$ 200              |          R$ 205 |          R$ 6,62 |   **−R$ 1,62** |

Arredondamentos são estimativas; o valor conciliado deve vir do provedor. Mesmo sem antecipação, essa referência consome R$ 5 com um total de aproximadamente R$ 150,84. Nas condições atuais sem parcela fixa, o limite matemático é aproximadamente R$ 167,22. Os limites comerciais precisam ser menores para cobrir os demais custos.

**Recomendação:** começar com Pix e cartão em uma parcela, faixa de preço aprovada e orçamento de margem. Não prometer R$ 5 com antecipação e parcelamento irrestritos para qualquer corrida. Alternativas comerciais: tarifa por faixa, percentual com mínimo, ou contrato negociado com subsídio explícito da Alpha. O atleta sempre vê o total antes de pagar; não há acréscimo surpresa no final.

## 4. Como fazer o split sem diminuir a parte do organizador

No Asaas, `netValue` é o valor após tarifas. O saldo não destinado a outras carteiras permanece na conta emissora. A orientação é emitir a cobrança na conta do responsável pela venda/serviço; no desenho proposto, normalmente será a conta/subconta do organizador, com comissão para a Alpha. [Regras e titularidade do split](https://central.ajuda.asaas.com/hc/pt-br/articles/32108475474331-Split-de-Pagamento).

Exemplo atual no cartão: R$ 55 viram R$ 53,36 líquidos. Se a cobrança for do organizador e o split para a Alpha for R$ 5, sobram **R$ 48,36** para ele. Para preservar R$ 50, a comissão financeira da Alpha precisaria ser **R$ 3,36** nesse cenário; com a antecipação simulada, **R$ 2,69**.

A especificação deve guardar separadamente: base do organizador, taxa comercial bruta de R$ 5, tarifas absorvidas, comissão financeira efetiva e eventuais compensações. A relação é `comissão efetiva = total líquido − base garantida`. Se ficar negativa, há necessidade de subsídio ou revisão do preço.

**Desenho a validar com o Asaas:** comissão calculada com tarifa contratada e prazo de recebimento definidos antes da cobrança, com tratamento das diferenças reais. Não assumir que é possível editar o split depois da captura a tempo de evitar o repasse. Mudanças de tarifa, antecipação posterior e parcelamento exigem nova validação.

Não resolver a conta emitindo indiscriminadamente vendas de terceiros na conta da Alpha. Se houver outro enquadramento comercial aceito pelo Asaas, documentá-lo antes. O mecanismo para compensar divergências e custos de saque precisa ser aprovado; o split sozinho não redistribui automaticamente toda despesa futura.

A antecipação também reduz o líquido usado pelo split. A integração precisa acompanhar divergências e liquidação, sem marcar comissão como recebida apenas porque foi solicitada. [Split em cobranças antecipadas](https://docs.asaas.com/docs/split-em-cobrancas-antecipadas).

## 5. Disponibilidade e saques

**Separar três momentos:** atleta pagou; dinheiro ficou disponível na carteira Asaas; organizador pediu transferência para seu banco.

O split credita as carteiras conforme o recebimento; não oferece agendamento livre da divisão. O saque bancário pode ser uma ação separada, solicitada pelo organizador. A futura configuração precisa impedir repasses bancários automáticos incompatíveis com essa escolha, inclusive opções habilitadas no próprio Asaas. [FAQ de split](https://docs.asaas.com/docs/split-faq), [transferências](https://docs.asaas.com/docs/transferencias).

A antecipação automática envia cobranças para análise e é descrita como exclusiva de pessoa jurídica. Não equivale a aprovação de todas as cobranças. [Antecipação automática](https://central.ajuda.asaas.com/hc/pt-br/articles/32085000697115-O-que-%C3%A9-a-antecipa%C3%A7%C3%A3o-autom%C3%A1tica).

**Ponto a confirmar para corridas futuras:** o simulador informa serviço prestado/produto entregue; a aprovação de antecipação da inscrição antes do evento não foi comprovada. A documentação exige simulação, eventualmente documentos e acompanhamento da decisão. Não contratar D+2 como promessa ao organizador antes de resposta comercial expressa. Promoções de antecipação do Asaas Tap ou maquininha não são evidência para checkout online.

No painel, mostrar: disponível para saque, a receber, bloqueado/em análise, saque solicitado, concluído e recusado. Exibir a previsão real, inclusive quando a antecipação for negada ou o limite esgotar.

Se a promessa for “sem taxa adicional para o organizador”, um saque de R$ 5.000 deverá entregar R$ 5.000; custos ficam com a Alpha e precisam caber no contrato/margem. Não apresentar R$ 4.200 como se fossem R$ 5.000 sem custo. Se houver uma antecipação opcional paga pelo organizador em outro plano, mostrar bruto, custo e líquido antes da confirmação.

Sugestão: saques agrupados a pedido, destino de titularidade validada, confirmação reforçada e histórico. Não permitir duas solicitações consumirem o mesmo saldo. Reserva para devoluções e chargebacks, se necessária, deve ter regra e comunicação próprias; não pode aparecer como dinheiro disponível.

## 6. Cadastro e jornada do atleta

**Proposta de produto:** cadastro com nome, e-mail verificado e acesso por senha ou link de acesso. Perfil reutilizável com data de nascimento, cidade/UF, telefone e documento quando necessário ao pagamento. Equipe opcional; modalidade, distância, categoria e tamanho da camisa dependem da prova. Data de nascimento é preferível à idade digitada porque permite calcular a idade na data do evento.

| Jornada                    | Comportamento proposto                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Atleta logado              | Preencher o perfil automaticamente, pedir revisão e escolher a categoria/distância da corrida                 |
| Novo atleta com conta      | Cadastro curto, verificação de e-mail e continuidade da inscrição                                             |
| Inscrição rápida           | Permitir comprar sem senha; criar registro provisório associado à compra                                      |
| Consultar inscrição rápida | Solicitar e-mail e enviar código/link de acesso; só após validação mostrar inscrições ou permitir criar senha |

**Não basta digitar um e-mail para visualizar os dados de outra pessoa ou assumir uma conta.** Resposta de recuperação deve ser neutra; aplicar expiração, limite de tentativas e associação segura. Organizador cadastrar alguém também não concede acesso à conta dessa pessoa. A proposta de autenticação deve ser revisada na implementação.

Dados de pagador e participante podem ser diferentes, por exemplo responsável pagando por atleta menor. Não criar uma subconta financeira para cada atleta: o atleta é cliente/participante; a subconta é do organizador. O cadastro interno reutilizável pode mapear clientes Asaas distintos por conta emissora.

Fluxo: escolher corrida → dados e regulamento → revisar total → reservar vaga → pagar → acompanhar confirmação. Voltar do aplicativo do banco não confirma pagamento. Mostrar “aguardando” até atualização do servidor, com Pix copia e cola, prazo, retomada da inscrição e tratamento de erro.

Depois de confirmada a inscrição: comprovante, dados da prova, código de inscrição e botão **“Fazer minha arte Eu Vou”** quando houver moldura do evento. Reaproveitar o editor atual, mantendo o bloqueio de baixar/enviar moldura sem foto. Abaixo, carrossel de corridas locais: checkout interno para provas integradas; WhatsApp para as externas. A interface deve deixar claro onde a inscrição será concluída.

## 7. Painel do organizador e regras de lotes

O painel deve ter visão geral e detalhe por corrida: confirmados, pendentes, reservas válidas, vagas disponíveis, cancelados, inscrições externas, receita, valores a receber e disponíveis, saques e exportação. “Inscritos” significa inscrições confirmadas; tentativas pendentes aparecem em outro contador.

### Capacidade e virada de lote

- Capacidade total do evento é única, somando vendas online e inscrições externas.
- Cada lote tem preço, quantidade e data final opcionais. Virada ocorre quando atingir a quantidade de confirmados **ou** chegar à data limite, o que acontecer primeiro.
- Reservas temporárias reduzem a disponibilidade, mas não são contabilizadas como atletas pagos. Com o lote todo reservado, aguardar pagamentos/expirações em vez de vender a mesma vaga novamente.
- Lote seguinte recebe a sobra do anterior, se essa regra estiver habilitada, sem ultrapassar o total do evento.
- Preço/lote ficam registrados na reserva por prazo limitado. Ao expirar, uma nova tentativa usa o lote vigente.
- Encerramento manual impede novas inscrições. A tela deve explicar se reservas já emitidas ainda poderão pagar até o vencimento.

**Exemplo:** total de 300 vagas; lote 1 com 100; lote 2 com 200. Na data da virada existem 70 confirmados e nenhuma reserva ativa. O lote 2 passa a poder vender **230**, e não mais 300. Se houver reservas do lote anterior, descontá-las temporariamente até pagar ou expirar; liberar no lote atual as vagas que vencerem.

Essas são regras propostas da plataforma, não funções prontas do Asaas. Exigem transações e bloqueio de concorrência no banco, além de política para Pix recebido depois da expiração. Pagamento tardio não pode sobrelotar a corrida: tentar realocar com autorização ou abrir atendimento/devolução.

### Inscrições vendidas pelo WhatsApp ou presencialmente

O organizador cadastra atletas um a um, com a ação **“Adicionar mais alguém”**. Ao concluir, a plataforma mostra participantes, valor recebido externamente, total de vagas e taxa agregada: cinco inscrições × R$ 5 = **um Pix de R$ 25 para a Alpha**.

A cobrança agrupada é receita da prestação da plataforma; não reprocessa os R$ 50 que o organizador já recebeu. Cada item fica associado à mesma fatura de taxas. Processamento do Pix reduz o líquido recebido pela Alpha: na tarifa atual, R$ 25 − R$ 0,24 = R$ 24,76; na referência pública, R$ 23,01. Agrupar economiza em relação a cinco cobranças separadas.

**Política inicial recomendada:** reservar as vagas enquanto o Pix da taxa está válido; confirmar as inscrições externas na plataforma quando a taxa for paga. Mostrar claramente que o pagamento do atleta foi informado pelo organizador, não verificado pelo Asaas. Caso se deseje confirmar antes de quitar a taxa, usar um plano de crédito explícito, com dívida, vencimento e limite — não misturar “atleta pagou” com “taxa da plataforma quitada”.

Exigir motivo e trilha de auditoria para edição, cortesia, cancelamento e exclusão. Remover um cadastro não apaga a dívida ou o recebimento já ocorrido. A responsabilidade por devolução de venda externa precisa estar prevista no acordo com o organizador.

## 8. Os três painéis e o que mais oferecer

| Área        | Conteúdo inicial                                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Atleta      | Perfil, inscrições e status, comprovantes, Pix pendente, ajuda, Eu Vou e próximas corridas                                           |
| Organizador | Corridas, lotes/capacidade, atletas pagos e pendentes, inscrições externas, financeiro e saques                                      |
| Alpha Set   | Organizadores e aprovação, corridas, totais, comissões brutas, custos absorvidos, margem, dívidas de taxas, conciliação e incidentes |

Relatórios semanais, mensais e por corrida devem separar **data da venda**, **confirmação do pagamento**, **liberação do saldo** e **saque**. Uma venda em janeiro pode liberar dinheiro em fevereiro. Exportação deve manter identificador da inscrição, lote, origem, valor, situação e datas; pendentes não entram na receita recebida.

Para a Alpha: navegar organizador → corridas → inscrições/financeiro, com filtros e consolidação. Distinguir taxa comercial de R$ 5, comissão efetivamente transferida, tarifa absorvida e margem. Saldo no Asaas é por conta; divisão por corrida exige razão financeira interna e conciliação, não uma conta bancária nova para cada corrida.

**Funcionalidades adicionais com valor para o organizador:**

1. Retirada de kit e check-in por QR, evitando entrega duplicada.
2. Estoque de camisas, categorias e distâncias; vagas por categoria quando necessário.
3. Lista de espera e reposição de vagas após cancelamento.
4. Cupons, cortesias e inscrição de equipes, com regra explícita para a taxa da plataforma.
5. Transferência de titularidade ou distância com aprovação e histórico.
6. Exportação para cronometragem, lista de kits e relatórios contábeis.
7. Alertas de lote perto do fim, pagamentos atrasados e falhas de conciliação.
8. Permissões para financeiro, cadastro e retirada de kits, com auditoria.
9. Página pública própria da corrida, regulamento, FAQ e compartilhamento.
10. Plano de contingência para internet fraca na entrega de kits, sem sincronização que permita confirmar duas entregas.

## 9. WhatsApp, e-mail ou push

| Canal                                        | Custo observado/referência                                                    | Avaliação                                                                        |
| -------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Mensagem na tela e histórico do atleta       | Sem tarifa de mensagem do Asaas                                               | Obrigatório; confirmação vem do servidor                                         |
| E-mail transacional próprio                  | Depende do serviço de e-mail e volume                                         | Recomendado para acesso, comprovante e recuperação                               |
| Web push                                     | Sem necessidade de inscrição no Apple Developer Program; há custo de operação | Complemento, exige permissão e suporte do dispositivo                            |
| WhatsApp de cobrança Asaas                   | R$ 0,55 por entregue                                                          | Configurações para eventos financeiros; não assumir texto livre ou CTA do Eu Vou |
| WhatsApp direto Meta, Brasil, utilidade, BRL | **R$ 0,0350** na faixa inicial consultada                                     | Referência para mensagem transacional aprovada, antes de custos adicionais       |
| WhatsApp direto Meta, Brasil, marketing, BRL | **R$ 0,3217** consultados                                                     | Conteúdo promocional pode ter categoria/custo diferente                          |

As notificações do Asaas se referem a cobranças e possuem canais configuráveis. Evitar ativar todos por padrão: uma cobrança pode gerar vários avisos pagos. [Notificações Asaas](https://docs.asaas.com/docs/notificacoes).

As tarifas da Meta foram verificadas no seletor oficial em Brasil/BRL. Cobrança depende de categoria e entrega; pode haver provedor intermediário, tributos e outras condições. Mil mensagens de utilidade na tarifa de lista representam R$ 35 de tarifa Meta; mil notificações Asaas de R$ 0,55 representam R$ 550. Não são produtos equivalentes. Revisar a tabela na implantação. [Tarifas oficiais da Meta](https://whatsappbusiness.com/products/platform-pricing/), [regras de cobrança](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing).

Uma confirmação de inscrição com instrução operacional pode ser candidata a utilidade, mas incluir divulgação de outras corridas pode alterar a classificação. Não prometer o preço de utilidade para qualquer texto. Fora da janela de atendimento, o contato iniciado pela empresa utiliza modelos aprovados; não automatizar pelo WhatsApp pessoal.

No iPhone, web push requer uma aplicação web adicionada à tela inicial em iOS compatível e autorização do usuário; não alcança automaticamente quem abriu um link no WhatsApp. Não é substituto único para comprovante/acesso. [Web push na Apple](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers).

**Recomendação de lançamento:** tela atualizada + área do atleta + e-mail próprio. Botão Eu Vou aparece após confirmação. Push como opção e WhatsApp automático em fase posterior, com modelo aprovado, preferência do usuário, orçamento e prevenção de mensagens duplicadas. Compartilhar uma arte pelo menu do celular continua sendo uma ação do usuário, distinta de envio automático de notificações.

## 10. Estrutura técnica sugerida

Aproveitar o backend e PostgreSQL existentes, acrescentando um domínio de inscrições separado do calendário editorial. Não é necessário iniciar com um novo sistema distribuído.

Entidades propostas: atleta/perfil, identidade de acesso, organizador/membros, conta financeira, evento vinculado ao calendário, distância/categoria, lote, reserva, inscrição, pedido, tentativa de pagamento, grupo de inscrições externas, cobrança de taxas, lançamento financeiro, saque, evento de webhook e notificação.

Manter estados separados:

| Registro                  | Estados exemplificativos                                                             |
| ------------------------- | ------------------------------------------------------------------------------------ |
| Inscrição                 | Rascunho, reservada, aguardando pagamento, confirmada, expirada, cancelada           |
| Pagamento                 | Pendente, em análise, confirmado, recebido, estorno solicitado/concluído, contestado |
| Financeiro do organizador | A receber, disponível, bloqueado, saque solicitado/concluído/recusado                |
| Taxa de inscrição externa | Pendente, quitada, vencida, cancelada com motivo                                     |

No cartão, confirmação e recebimento são eventos distintos: a inscrição pode ser confirmada conforme aprovação do pagamento, enquanto o saldo ainda não está disponível. Não esperar 32 dias para reconhecer o atleta, nem tratar criação da cobrança como pagamento. Pix em análise cautelar também precisa de tratamento. [Eventos de cobranças](https://docs.asaas.com/docs/payment-events).

A confirmação deve ser feita no servidor, por webhook autenticado e conferência da cobrança, valor, titular e referência do pedido. Persistir eventos, processar com idempotência, tolerar repetição e reconciliar falhas. Não confiar no redirect de sucesso do navegador. [Webhooks](https://docs.asaas.com/docs/webhooks-2).

A autenticação configurada do webhook utiliza `asaas-access-token`; não confundir com chave da API. Chaves ficam exclusivamente no servidor, segregadas por ambiente e conta, com permissões mínimas e sem conteúdo em logs. [Autenticação dos webhooks](https://docs.asaas.com/docs/error-403-forbidden).

Controlar idempotência também em criação de pedido, tentativa de cobrança, taxa agrupada, saque e devolução. Timeout não autoriza emitir uma segunda cobrança às cegas. Reconciliar estornos parciais e splits afetados; pedido de devolução não significa dinheiro devolvido. [Estornos](https://docs.asaas.com/docs/estornos).

Preferir checkout hospedado/tokenização aprovada para evitar armazenar dados de cartão. Contas de organizadores devem ter isolamento de acesso, auditoria e confirmação reforçada para saques/alteração bancária. Coletar apenas dados necessários, definir retenção e termos com revisão adequada; dados de saúde, se futuramente solicitados, exigem tratamento próprio.

## 11. Homologação, etapas e decisões pendentes

A documentação exige conta-pai de pessoa jurídica para criação de subcontas. BaaS e não-BaaS têm jornadas diferentes de ativação/documentação; não assumir que todos os organizadores poderão operar imediatamente após preencher um formulário. [Subcontas](https://docs.asaas.com/docs/criacao-de-subcontas).

O fluxo publicado prevê avaliação inicial com até **10 subcontas**, **R$ 2.000 em cobranças por subconta** e até **60 dias**, além de adequações de marca/responsabilidade conforme a operação. Uma corrida de 300 × R$ 55 = R$ 16.500 já ultrapassa esse teto de avaliação. Solicitar homologação comercial/regulatória antes do lançamento, sem depender desses limites para uma corrida real. [Aprovação de subcontas](https://docs.asaas.com/docs/detalhamento-do-fluxo-de-aprova%C3%A7%C3%A3o-de-subcontas).

### Perguntas objetivas para o Asaas

1. Qual modelo é aprovado para marketplace de inscrições de corridas futuras? BaaS ou não-BaaS? Quais exigências para organizadores CPF/CNPJ e conta-pai?
2. As condições atuais de Pix R$ 0,24, cartão 2,99% + R$ 0 e antecipação 1,1% podem valer nas subcontas? Qual validade e volume mínimo?
3. Como preservar a base líquida do organizador, cobrando tarifas e antecipação economicamente da Alpha? Há cobrança centralizada de tarifas ou regra comercial específica? Como absorver divergências de centavos sem depender de edição tardia do split?
4. Inscrições pagas antes da corrida são elegíveis a antecipação? Que documentos e evidência de serviço são aceitos? Há prazo mínimo até o evento, reserva ou limite por organizador?
5. D+2 vale para quais cobranças e titulares? A configuração automática é aprovada para esta operação e qual a tarifa efetiva por prazo/parcela?
6. Como garantir saques somente a pedido? Qual tarifa por titularidade, valor, franquia, tipo de conta e canal? Pode ser absorvida pela conta-pai?
7. O custo de R$ 12,90 por subconta é de criação, recorrente ou condicionado ao plano? Há outras cobranças de operação/split, manutenção ou análise?
8. Quais são as responsabilidades, devoluções de tarifas, reservas e débitos em estorno/chargeback, inclusive após saque e com split?
9. Qual o processo e prazo para concluir a avaliação da plataforma antes de ultrapassar R$ 2.000 por organizador?

### Prova de conceito futura no sandbox

| Teste                                         | Resultado esperado                                           |
| --------------------------------------------- | ------------------------------------------------------------ |
| Pix normal e vencido                          | Confirmar só após pagamento válido; liberar reserva expirada |
| Última vaga comprada simultaneamente          | Uma venda por vaga, sem sobrelotação                         |
| Cartão aprovado, recusado e em análise        | Inscrição e saldo com estados corretos                       |
| R$ 55 com split e tarifas reais               | Base do organizador preservada, margem conciliada            |
| Antecipação aceita, negada e sem limite       | Prazo real exibido, sem promessa automática de D+2           |
| Virada por data/quantidade e reservas antigas | Sobra carregada sem duplicar capacidade                      |
| Cinco inscrições externas                     | Um Pix de R$ 25 vinculado aos cinco participantes            |
| Webhook duplicado, atrasado ou indisponível   | Sem duplicar vaga, taxa, saque ou mensagem                   |
| Estorno parcial/total e contestação           | Razão financeiro e participação atualizados                  |
| Saque duplo ou falha de transferência         | Saldo protegido, resultado conciliado                        |
| Conta provisória e e-mail de terceiro         | Acesso somente após verificação de titularidade              |
| Eu Vou em evento com/sem moldura              | Liberação correta e exportação somente com foto              |

### Ordem recomendada

1. **Fechar viabilidade comercial:** respostas acima, enquadramento e tabela de margem; aprovar regulamentos e política de cancelamento.
2. **Especificar o produto:** três painéis, perfil/inscrição rápida, dados mínimos, lotes e reservas, inscrições externas e razão financeiro.
3. **Construir e validar no sandbox:** Pix, cartão em uma parcela, split, confirmação e saques; nenhuma promoção automática para produção.
4. **Piloto controlado:** poucos organizadores aprovados, conciliação e atendimento acompanhados.
5. **Evoluir:** parcelamento/antecipação se viáveis, WhatsApp automático, kits/check-in, equipe, cupons e lista de espera.

A primeira entrega financeira recomendada é **inscrição + confirmação confiável + controle de vagas + financeiro conciliável**. A arte Eu Vou e o calendário atual entram nessa jornada; o preço fixo e o prazo de saque só devem ser anunciados depois das condições comerciais confirmadas.
