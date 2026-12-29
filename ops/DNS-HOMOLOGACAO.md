# DNS da homologação

Criar no Cloudflare, zona `alphasetstudio.com.br`. CNAME com **Somente DNS** (nuvem cinza), TTL automático. Não alterar os registros atuais.

| Tipo  | Nome                             | Conteúdo                                                                          |
| ----- | -------------------------------- | --------------------------------------------------------------------------------- |
| CNAME | `homolog`                        | `9ytms1fn.up.railway.app`                                                         |
| TXT   | `_railway-verify.homolog`        | `railway-verify=b4a20f749b6b0f60011fbf95a40f2ca3a17d6a84abdf4817cdf45c452d75a34a` |
| CNAME | `gestor-homolog`                 | `8hdcog5z.up.railway.app`                                                         |
| TXT   | `_railway-verify.gestor-homolog` | `railway-verify=ec747927496208d8945efb875b8782eebafe6149a5cd6b6ef495f898687b5369` |
| CNAME | `agenda-homolog`                 | `03ejb2ti.up.railway.app`                                                         |
| TXT   | `_railway-verify.agenda-homolog` | `railway-verify=8898cc845593f1be4a5eac406a5540c0eaf0da6384849229b3d55f99bafe6009` |

Após salvar, aguarde a Railway confirmar domínio e certificado.
