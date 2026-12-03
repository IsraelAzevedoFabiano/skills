# Skills e travas compartilhadas

Três skills próprias, para usar **ao lado** do [`mattpocock-skills`](https://github.com/mattpocock/skills).

O conjunto do Matt dá o fluxo de trabalho: entrevista, spec, tíquetes, implementação, revisão. O que
ele não tem é **constituição** — o documento que prevalece sobre spec, plano e prompt, e que só se
muda emendando. O Spec Kit tem constituição, mas amarra o processo inteiro em volta dela. Este repo
pega só a peça que falta e a encaixa no fluxo do Matt.

| Skill | Invocação | O que faz |
|---|---|---|
| `/constituicao` | só você digita | Escreve ou emenda `CONSTITUTION.md` **a partir da conversa atual**. Sem entrevista. |
| `conformidade-constitucional` | você ou o agente | Confere spec, tíquetes, plano ou diff contra a constituição, princípio por princípio. |
| `/conduzir-lote` | só você digita | Conduz um lote de issues em sessões vinculadas, com você falando só com o chat principal. |

A segunda é a que faz a coisa funcionar. Uma constituição que ninguém confere é um arquivo bonito.
`conformidade-constitucional` é model-invoked, com gatilhos que casam com escrever spec, derivar
tíquetes, implementar, commitar e revisar; mas gatilho é chance, não garantia. O que garante é o
portão no commit, descrito em [O ciclo não depende de lembrar](#o-ciclo-não-depende-de-lembrar).

## Instalação

Com Node, Git e os CLIs das ferramentas instalados, um comando na copia deste repo
prepara o projeto: instala os plugins de governanca e do Matt em cada CLI disponivel,
as travas dos dois ambientes e confere o bloqueio. No Windows:

```powershell
.\scripts\init-project.ps1 -Destino C:\caminho\do\projeto -User
```

Linux/macOS: `sh scripts/init-project.sh /caminho/do/projeto --user`.
Para atualizar um projeto ja semeado, repita o comando. No Codex, a revisao de confianca
em `/hooks` continua obrigatoria apos uma alteracao; o instalador nao a ignora.
Sem um CLI, seus hooks ficam preparados e a ausencia dos plugins e informada.

O mesmo comando instala, **obrigatoriamente**, o `rtk` e o `caveman`
(`scripts/instalar-rtk-caveman.js`; falha se algo der errado, e repetir e seguro):

- `rtk`: edicao `rtk-oss` (rtk-ai/rtk, Apache-2.0; nunca `rtk-proxy` nem a BUSL), versao fixada,
  binario baixado so se o SHA-256 conferir com o fixado no script. Vai para `~/.local/bin`
  (no Windows, `rtk.exe`; ponha a pasta no PATH) e roda `rtk init -g --auto-patch`, que poe o hook
  nativo do Claude Code e do Codex. Telemetria fica desligada. Para subir de versao, troque
  `VERSAO` e os SHA-256 no script pelos do `checksums.txt` do release.
- `caveman` (comunicacao enxuta): no Claude Code, o plugin `caveman` (escopo user). Exige o Claude CLI.
  **Manual**: no Codex e no Antigravity o instalador nao faz nada. Rode uma vez
  `npx @caveman-ai/cli@latest` (cobre Codex e demais agentes; `$caveman` no Codex) e confira no
  Antigravity pelo `INSTALL.md` de JuliusBrussee/caveman.

**Uma vez por máquina**, não por projeto. As duas linhas abaixo instalam no escopo `user`.

```bash
# o conjunto do Matt, do marketplace oficial, com auto-update
claude plugin install mattpocock-skills

# a governança: este repo
claude plugin marketplace add IsraelAzevedoFabiano/skills
claude plugin install israel-skills@israel
```

Confira com `claude plugin list`. Reinicie a sessão para as skills carregarem.

Não instale o conjunto do Matt por `npx skills add` ao mesmo tempo que pelo plugin: dá tudo em
duplicidade. Plugin é assinatura, read-only, atualiza quando ele publica. O `skills.sh` copia
arquivos editáveis para dentro do projeto. Escolha um; aqui a escolha é plugin.

## Num projeto novo

Primeiro, um comando no terminal, de dentro deste repo:

```sh
./scripts/init-project.sh /caminho/do/projeto --user
```

Windows: `.\scripts\init-project.ps1 -Destino C:\caminho\do\projeto -User`

Ele copia `template/` para o projeto, declara os dois plugins no `.claude/settings.json` de lá
(que é o `pyproject.toml` da metodologia: quem clonar o projeto recebe os plugins ao abrir a
sessão), instala a blindagem de segredos, o portão do ciclo e a conferência de lint antes de terminar, e
roda as baterias que os conferem. É idempotente, e `--user` estende a blindagem (não o portão nem
a conferência) a todo repositório da máquina.

Depois, três comandos na sessão, na ordem, uma vez cada:

```
/setup-matt-pocock-skills    → docs/agents/*.md + bloco ## Agent skills no CLAUDE.md
/grill-with-docs             → entrevista + GLOSSARY.md (o glossário) + docs/adr/
/constituicao                → CONSTITUTION.md, derivada da conversa que acabou de acontecer
```

A ordem importa. `/constituicao` não entrevista: ela sintetiza. Rodada antes do `/grill-with-docs`
ela não tem material, e vai dizer isso.

Projeto semeado antes do Matt 1.3 tem `CONTEXT.md`. As skills dele agora só procuram
`GLOSSARY.md`: `git mv CONTEXT.md GLOSSARY.md` (e `CONTEXT-MAP.md` para `GLOSSARY-MAP.md`).

Depois, o ciclo de trabalho de sempre:

```
/grill-with-docs → /to-spec → /to-tickets → /implement ou /implement-spec → /code-review → pr → /retro
```

- `/implement` faz um tíquete na sessão atual. `/implement-spec` faz a spec inteira: lê os tíquetes
  como grafo, roda implementadores em worktrees paralelos e junta tudo numa branch de integração.
  `/conduzir-lote` é a alternativa quando você quer conversar com cada frente pelo chat principal.
- `pr` é model-invoked: o agente a usa sozinho ao escrever o corpo do PR ou MR.
- `/retro` olha a sessão que acabou e sugere mudança no ambiente (checagem automática, padrão de
  código, instrução), não no código. É onde um "o agente esqueceu o teste de novo" vira trava.

## O ciclo não depende de lembrar

`conformidade-constitucional` e `tdd` **não** entram sozinhas com confiança. Os gatilhos da
descrição aumentam a chance, não garantem, e as sessões mostraram o padrão: implementação pedida em
linguagem natural ("pode implementar os tíquetes") não carrega nenhuma das duas. No Claude Code
Desktop e na web é pior, porque as skills user-invoked (`/implement`, `/implement-spec`,
`/to-spec`, `/constituicao`) somem da lista do modelo, e o `tdd` que o `/implement` chamaria nunca
é chamado.

Por isso, duas camadas:

1. **Instrução no `CLAUDE.md`.** O ponteiro que a `/constituicao` escreve em `## Constituição`
   manda chamar `tdd` antes de editar código e `conformidade-constitucional` antes de entregar spec,
   tíquetes, plano, commit ou MR. É o único texto que toda sessão carrega.
2. **Portão no commit.** O hook `.claude/hooks/ciclo-antes-do-commit.js`, que o `init-project`
   instala, nega o `git commit` que leva código quando a sessão não chamou `tdd`, quando editou
   código de produção antes de chamá-la, ou, havendo `CONSTITUTION.md`, quando não chamou a
   conferência. A negação diz o que falta; o agente roda e tenta de novo.

O portão lê a transcrição da sessão e das subagentes dela. Ele não vê edição feita por Bash
(`sed`, heredoc) para conferir a ordem, e só existe no Claude Code. Caminho que não é código para
o projeto (infra, dados) vai em `.claude/ciclo.json`, `{ "ignorar": ["^infra/"] }`, decisão do
dono do projeto. Projeto já semeado recebe o portão rodando o `init-project` de novo.

## Lint e tipos antes de terminar

Em projeto Python com uv, o hook `.claude/hooks/lint-e-tipos-antes-de-terminar.js`, em `Stop` e
`SubagentStop`, roda `ruff check`, `ruff format --check`, `mypy` e `lint-imports` quando o agente
vai terminar. Se alguma acusar, devolve o trabalho ao agente com a saída; na segunda tentativa
seguida libera e avisa, para não prender o agente num laço. A suíte fica de fora por ser lenta.

Ele não barra o que não é lint sujo. Sem `pyproject.toml`, sai calado. Com o working tree igual ao
HEAD, a sessão não mudou nada e não há o que conferir. Ferramenta que não está no ambiente do
projeto (o uv responde `Failed to spawn`, como num worktree cortado de um commit antigo) é pulada,
com aviso numa linha. Limite: quem commita antes de terminar deixa o tree limpo e passa sem
conferência; a esteira continua sendo a garantia.

## Blindagem de segredos

A politica compartilhada intercepta acessos explicitos a `.env` e credenciais nos hooks
suportados pelo Claude e pelo Codex. O bloqueio depende da instalacao e ativacao no harness.
Os limites e a etapa de confianca do Codex estao descritos abaixo; nao e isolamento do sistema
de arquivos nem garantia de que qualquer agente esteja coberto.

| Peça | O que faz |
|---|---|
| `guardrails/block-secrets.js`, copiado para `template/.claude/hooks/` e `template/.codex/hooks/` | Hook `PreToolUse` que nega Read, Edit, Write, Glob, Grep, Bash e PowerShell quando o alvo é `.env*`, `.pem`, `.key`, `.p12`, `id_rsa`, `.netrc`, `.npmrc`, `.pgpass`, `credentials`, `secrets.*` |
| `template/scripts/aplicar-blindagem.js` | Faz merge do `permissions.deny` e do hook no `settings.json`, e dos padrões no `.gitignore` do repo |
| `template/.claude/hooks/test.js` | `node .claude/hooks/test.js`: 25 casos, metade deles falso positivo |

Arquivo de exemplo (`.env.example`, `.env.exemplo`, `.env.sample`) passa de propósito: não carrega
segredo, e é por ele que o agente descobre quais variáveis existem sem ver valor nenhum.

Três decisões que explicam o desenho:

**Bloqueio, não princípio.** Uma regra escrita em prompt ou em `CONSTITUTION.md` não impede ninguém
de rodar `cat .env`; o hook impede. É o terceiro mecanismo desta lista abaixo aplicado a segredo:
configuração vive em arquivo.

**Só comando que lê dispara.** O hook checa o comando inteiro contra uma lista de leitores (`cat`,
`grep`, `sort`, `python`, `node`, `Get-Content`…). `ls`, `find`, `rm`, `git` e `echo` citam o nome
do arquivo sem abrir o conteúdo, e passam. Sem isso, `echo ".env" >> .gitignore` seria bloqueado.

**Metade da bateria testa falso positivo.** O risco real de um filtro assim não é deixar passar, é
travar trabalho legítimo. O falso positivo que sobra é o comando composto: um leitor numa parte e
`.env` em outra bloqueia tudo. A saída é rodar os comandos separados, nunca desligar o hook.

## Sem coautoria de IA

Nenhuma IA assina commit, PR ou código do dono da máquina. Vale para todo projeto da máquina e
para qualquer agente, inclusive os que ainda não estão instalados, porque a última camada é o Git.
Uma vez por máquina:

```sh
node scripts/sem-coautoria-ia.js
```

`init-project` com `--user` (ou `-User`) já roda isto. Repita depois de um `git pull` aqui.

| Camada | Onde | O que cobre |
|---|---|---|
| Atribuição desligada | `~/.claude/settings.json`: `attribution.commit` e `attribution.pr` vazios | O Claude Code para de pôr `Co-Authored-By` e "Generated with" |
| Instrução global | bloco entre marcadores em `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md` e, se a ferramenta existir, `~/.copilot/copilot-instructions.md` e `~/.gemini/GEMINI.md` | PR, MR, issue e código, que o Git não vê |
| Hook global do Git | `hook.sem-coautoria-ia` no `~/.gitconfig`, rodando `~/.config/git/sem-coautoria-ia/remover-coautoria-ia.sh` no `commit-msg` | Qualquer agente, configurado ou não |

O hook é por configuração (Git 2.54+), não por `core.hooksPath`: roda **além** do hook do
repositório, então vale em projeto com husky ou `pre-commit` sem tomar o lugar deles. Com Git mais
antigo o instalador avisa e aplica só as duas primeiras camadas.

O filtro tira trailers `Co-authored-by`, `Assisted-by`, `Signed-off-by`, `Generated-by` e afins
cujo valor cite uma IA (Claude, Anthropic, OpenAI, Codex, ChatGPT, GPT, Copilot, Gemini, Cursor,
Aider, Windsurf e outras), linhas "Generated with ..." de IA e linhas que começam com 🤖. Casa
palavra inteira: `Claudemir` e `Claudete` ficam. `node scripts/test-sem-coautoria-ia.js` prova os
dois lados num `HOME` descartável.

Limites: `git commit --no-verify` pula o hook, e mensagem escrita fora do Git (descrição de MR,
squash feito no servidor) depende só da instrução.

## Por que isto se desvia menos que um prompt

Quatro mecanismos, do mais fraco ao único que não depende do modelo:

**1. A `description` do frontmatter entra no contexto do sistema.** Skill model-invoked carrega
gatilhos ricos ("use ao escrever uma spec, ao quebrar trabalho em tíquetes…") e o harness injeta
isso em toda sessão. Skill user-invoked leva `disable-model-invocation: true` e só dispara quando
você digita. A descrição está sempre lá, mas quem decide chamar é o modelo: gatilho rico aumenta a
chance, não garante. As sessões mostraram a conformidade disparando só quando alguém a citava.

**2. Dependência é chamada de ferramenta, não link.** `Call the Skill tool with "grilling"`, nunca
`/grilling` solto na prosa nem `../grilling/SKILL.md`. Nomear a ferramenta tem taxa de acerto muito
maior. Regra dura, herdada do conjunto do Matt: skill user-invoked **nunca** é alcançável por outra
skill; quando um passo depende de uma, a instrução é para o humano rodar.

**3. Configuração vive em arquivo, e a skill falha explicitamente sem ele.** As skills do Matt
começam com "o tracker deveria ter sido fornecido; se não, diga ao usuário para rodar
`/setup-…`". Elas param em vez de improvisar. Prompt degrada em silêncio; arquivo ausente para o
fluxo.

**4. Portão que nega a ação.** Os três acima dependem de o modelo ler e obedecer. Hook não: o
`ciclo-antes-do-commit.js` nega o commit sem `tdd` e sem conferência, e o
`block-secrets.js` nega a leitura de segredo. Regra que importa a ponto de doer quando falha vira
hook; o resto fica em texto.

## Um detalhe que custa caro se ignorado

O `setup-matt-pocock-skills` **reescreve** o bloco `## Agent skills` do `CLAUDE.md`. Por isso
`/constituicao` escreve o ponteiro dela numa seção `## Constituição` de nível superior, fora daquele
bloco. Ponteiro colocado lá dentro é apagado na próxima vez que o setup rodar.

## Constituição: o que é e o que não é

A regra de validação vem do Spec Kit: princípio é **declarativo, verificável e sem linguagem vaga**.

Ser específico do domínio não é defeito. A constituição do próprio Spec Kit manda subclassar
`MarkdownIntegration` e rejeita `Optional` em favor de `str | None`. O que reprova um princípio é
vagueza, não especificidade.

| Vai para | Quando |
|---|---|
| `CONSTITUTION.md` | regra vinculante sobre toda alteração, com racional |
| spec (`/to-spec`) | comportamento de uma feature |
| ADR (`docs/adr/`) | uma decisão e o trade-off que a produziu |
| `GLOSSARY.md` | definição de um termo do domínio |
| config do linter | preferência de formatação |

Detalhe do formato que quase todo mundo erra: o **relatório de impacto** no topo do arquivo é
material de trabalho para revisão humana e **sai antes do commit**. Não é histórico — o histórico é
o git. Relatórios empilhados de emendas antigas são lixo que empurra o documento para baixo.

## Conduzir um lote

`/conduzir-lote` serve ao Claude Code no app desktop, que abre sessões vinculadas a uma sessão
principal. A sessão em que você digita o comando é a **gerente**; as que ela abre são as
**frentes**, uma por grupo de issues e por MR.

- **Um chat só.** A frente fala só com a gerente, e você fala só com a gerente. Dúvida, pedido de
  comando e decisão chegam a você no chat principal.
- **Planejar antes de abrir.** Grupos, ordem, costuras de teste, dúvidas previsíveis e autorizações
  se acordam com você antes de a primeira frente abrir. Costura confirmada é o que deixa a frente
  rodar a skill `tdd` sem parar para perguntar.
- **Dúvida antes do MR.** A frente implementa tudo o que pode, passa pelas revisões, traz as dúvidas
  à gerente e só abre o MR com as respostas. A decisão fica na descrição do MR, ou em ADR quando
  vale além dele.
- **O ciclo se confere no registro.** `scripts/conferir-ciclo.js` lê os registros da frente e diz
  quais skills ela chamou de fato; `scripts/simular-merges.js` mostra os conflitos da ordem de merge
  antes de ela acontecer.

## Desenvolver localmente

```bash
./scripts/link-skills.sh
```

Symlinka as skills deste repo em `~/.claude/skills` e `~/.agents/skills`, para editar e ver o efeito
na sessão seguinte sem republicar o plugin. Se você já instalou o plugin, desinstale antes
(`claude plugin uninstall israel-skills`) para não ficar com as skills em duplicidade.

## Créditos

O fluxo, a estrutura de buckets e as convenções de invocação são de
[mattpocock/skills](https://github.com/mattpocock/skills) (MIT). O formato da constituição, a
disciplina de emenda e as regras de validação vêm de
[github/spec-kit](https://github.com/github/spec-kit) (MIT).

## Codex: skills e hooks de segredos

Migracao adicionada em 2026-10-20. As skills de governanca ja incluem `agents/openai.yaml`;
se o plugin `israel-skills` ja aparece no Codex, nao instale copias adicionais das skills.
A instalacao dos hooks abaixo e independente do plugin e nao muda os hooks do Claude.

Uma vez por maquina, na raiz deste repositorio:

```powershell
node scripts/install-codex-hooks.js --user
```

O comando usa `CODEX_HOME`, quando definido, ou `~/.codex`. Instala os scripts em
`hooks/israel-skills/` e faz merge em `hooks.json`. Preserva os outros eventos e hooks,
faz backup dos arquivos alterados e nao duplica a entrada quando repetido. Nao muda
`config.toml`, permissoes nem registros de confianca. Requer Node ao instalar. Na execucao,
usa o Node do PATH ou o caminho real do Node que rodou o instalador, como na correcao
`c5e50cf` do Claude. Falha ao executar o hook retorna codigo 2 para bloquear a chamada.

Para instalar somente num projeto, em vez do escopo de usuario:

```powershell
node scripts/install-codex-hooks.js --project C:\caminho\do\projeto
```

Nao e necessario instalar nos dois escopos: os hooks se somam. Os comandos usam caminhos
absolutos para funcionar mesmo quando o agente esta num subdiretorio. Ao mover o projeto ou
copiar para outra maquina, execute o instalador novamente para ajustar esses caminhos.
Os instaladores `init-project.*` copiam os dois adaptadores. O setup instala as travas antes
dos plugins opcionais; sem Claude CLI, as travas continuam sendo instaladas. Com `--user`
ou `-User`, o Codex usa o escopo de usuario; sem essa opcao, usa somente o projeto.

### Ativacao obrigatoria no Codex

Abra uma nova sessao, use `/hooks`, revise a entrada **Israel skills: conferindo acesso a
segredos** e marque-a como confiavel. Hooks novos ou alterados ficam ignorados ate essa revisao.
No escopo de projeto, a camada `.codex/` tambem precisa ser confiavel. Uma politica gerenciada
pode desativar hooks ou permitir apenas os administrados; nesse caso, a instalacao de usuario
nao se sobrepoe a ela. Nao use bypass de confianca para validar a instalacao.

A documentacao oficial descreve o [contrato e a confianca dos hooks](https://learn.chatgpt.com/docs/hooks).
O Codex representa comandos de terminal como `Bash` no hook, inclusive `exec_command`;
`apply_patch` chega com o patch no campo `command`. O matcher desta instalacao cobre todos os
nomes de ferramentas locais suportadas, incluindo MCP, e o script examina seus argumentos.

### Verificacao sem segredos reais

```powershell
node template/.codex/hooks/test.js
node scripts/test-install-codex-hooks.js
node template/.claude/hooks/test.js
```

Os testes mandam payloads JSON ficticios ao hook e conferem a decisao, sem executar o comando
contido no payload. A bateria do instalador usa pasta temporaria. Para verificar a integracao
real apos confiar no hook, crie um projeto descartavel com uma `.env` contendo apenas um marcador
ficticio e um `.env.example` ficticio: a leitura do primeiro deve ser negada e a do exemplo permitida.
Isso e diferente de rodar os testes do script: estes nao provam que o aplicativo carregou o hook.
Nunca use um `.env` real como teste de ativacao.

### Limites da protecao

Esta migracao e uma barreira adicional para acessos explicitos, nao isolamento de arquivos.
O filtro nao interpreta completamente shell, JavaScript ou Python. Caminhos calculados, codigo
em scripts ja existentes, buscas amplas, links e ferramentas com argumentos desconhecidos podem
nao revelar o alvo ao hook. Ferramentas hospedadas e alguns caminhos especializados nao passam
por `PreToolUse`; entradas em uma sessao de terminal ja iniciada tambem nao o executam novamente.
Erros ou timeout do proprio hook podem nao bloquear a chamada no Codex.

Para garantir que um processo nao possa ler um segredo, use tambem restricoes reais do sistema
de arquivos/sandbox, definidas e verificadas para o ambiente. `.gitignore`, regras de prompt e
este filtro nao substituem essa restricao. Nao alteramos ACLs, politicas corporativas ou o
sandbox automaticamente como parte desta migracao.


## Manter as travas agnosticas de ferramenta

A fonte editavel e `guardrails/block-secrets.js`. O contrato JSON PreToolUse e compativel com
Claude e Codex; a descoberta/configuracao difere por ferramenta. Os adaptadores sao copias
identicas e autonomas para que os templates e hooks de usuario nao dependam deste checkout.
Nunca altere apenas uma copia. Depois de mudar a politica ou o instalador Codex:

```sh
node scripts/sync-guardrails.js
node scripts/sync-guardrails.js --check
node template/.codex/hooks/test.js
node template/.codex/hooks/test.js template/.claude/hooks/block-secrets.js
node template/.claude/hooks/test.js
node scripts/test-install-codex-hooks.js
```

O teste `--check` acusa divergencia entre as copias; novos casos de bloqueio e de acesso legitimo
precisam passar nos dois adaptadores. Ferramenta nova exige adaptador, documentacao da cobertura
e teste do carregamento: copiar um SKILL.md nao ativa uma trava. Projetos ja semeados precisam
receber novamente o template atualizado; a instalacao global Codex se atualiza repetindo `--user`.

Os manifests existentes continuam sendo a distribuicao das skills. Esta mudanca nao publica uma
nova versao de skills nem as instala em duplicidade. O commit da migracao e local ate ser enviado.

A esteira `.github/workflows/guardrails.yml` executa essa bateria em Windows e Linux e recusa
copias divergentes. Validacao local desta migracao: 66 casos por adaptador, 25 casos legados,
merge/idempotencia/backup do instalador e semeadura PowerShell em projeto descartavel. Nenhum
`.env` real foi aberto. O validador Claude atual aceita o marketplace. O `CLAUDE.md` de manutencao mora em
`.claude/CLAUDE.md`: na raiz, o `plugin validate --strict` o acusa, porque a raiz e a do plugin.
As skills e os manifests nao foram alterados nesta migracao.
