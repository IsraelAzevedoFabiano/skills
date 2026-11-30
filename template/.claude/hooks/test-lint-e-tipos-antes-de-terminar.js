#!/usr/bin/env node
// Bateria do hook lint-e-tipos-antes-de-terminar.js: bloqueia quando uma conferencia acusa, libera
// quando tudo esta limpo, nao prende o agente num laco, fica calado fora de projeto Python e nao
// barra working tree sem mudanca nem ferramenta ausente no ambiente do projeto. O uv e trocado pelo duble uv-falso-da-bateria.js, para a bateria rodar em
// segundos e sem depender do estado do codigo.
// Uso: node .claude/hooks/test-lint-e-tipos-antes-de-terminar.js

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const HOOK = path.join(__dirname, 'lint-e-tipos-antes-de-terminar.js');
const UV_FALSO = path.join(__dirname, 'uv-falso-da-bateria.js');

// As conferencias do hook, pelo inicio do comando. Conferencia nova no hook entra aqui tambem.
const CONFERENCIAS = ['ruff check', 'ruff format --check', 'mypy', 'lint-imports'];

const pastaComProjeto = fs.mkdtempSync(path.join(os.tmpdir(), 'bateria-lint-'));
fs.writeFileSync(path.join(pastaComProjeto, 'pyproject.toml'), '');
const pastaSemProjeto = fs.mkdtempSync(path.join(os.tmpdir(), 'bateria-lint-'));
const pastaSemUv = fs.mkdtempSync(path.join(os.tmpdir(), 'bateria-lint-'));
// Repositorio git com um commit: limpo, o hook nao confere; com mudanca, confere.
const pastaComGit = fs.mkdtempSync(path.join(os.tmpdir(), 'bateria-lint-'));
fs.writeFileSync(path.join(pastaComGit, 'pyproject.toml'), '');
const git = (...argumentos) => spawnSync('git', ['-c', 'user.name=b', '-c', 'user.email=b@b', ...argumentos], { cwd: pastaComGit });
git('init', '-q');
git('add', '.');
git('commit', '-q', '-m', 'inicio');
const arquivoDasChamadasAoUv = path.join(pastaComProjeto, 'chamadas.txt');

// Roda o hook como o Claude Code roda: JSON em stdin, resposta (ou nada) em stdout.
function rodarHook({ pasta = pastaComProjeto, acusa = [], ausente = [], segundaTentativa = false, saida, semUv }) {
  fs.rmSync(arquivoDasChamadasAoUv, { force: true });
  const ambiente = {
    ...process.env,
    UV_FALSO_ACUSA: acusa.join(','),
    UV_FALSO_AUSENTE: ausente.join(','),
    UV_FALSO_CHAMADAS: arquivoDasChamadasAoUv,
  };
  if (saida) ambiente.UV_FALSO_SAIDA = saida;
  if (semUv) {
    // No Windows a variavel chama `Path`; sobra uma so, apontando para uma pasta sem o uv.
    for (const nome of Object.keys(ambiente)) if (nome.toUpperCase() === 'PATH') delete ambiente[nome];
    ambiente.PATH = pastaSemUv;
  } else ambiente.LINT_E_TIPOS_UV_FALSO = UV_FALSO;
  const entrada = JSON.stringify({ cwd: pasta, stop_hook_active: segundaTentativa });
  const r = spawnSync(process.execPath, [HOOK], { input: entrada, env: ambiente, encoding: 'utf8' });
  return {
    resposta: r.stdout ? JSON.parse(r.stdout) : null,
    codigo: r.status,
    chamouUv: fs.existsSync(arquivoDasChamadasAoUv),
    chamadasAoUv: fs.existsSync(arquivoDasChamadasAoUv)
      ? fs.readFileSync(arquivoDasChamadasAoUv, 'utf8').trim().split('\n')
      : [],
  };
}

const hookBloqueou = (r) => r.resposta?.decision === 'block';

const CASOS = [
  ['libera quando tudo esta limpo', () => rodarHook({}), (r) => r.resposta === null && r.codigo === 0],
  [
    // Pega a lista acima fora de sincronia com o hook: conferencia a mais ou a menos de um lado.
    'chama cada conferencia uma vez, e so elas',
    () => rodarHook({}),
    (r) =>
      r.chamadasAoUv.length === CONFERENCIAS.length &&
      CONFERENCIAS.every((nome) => r.chamadasAoUv.filter((c) => c.startsWith(nome)).length === 1),
  ],
  ...CONFERENCIAS.map((nome) => [
    `bloqueia quando ${nome} acusa, com a saida dela`,
    () => rodarHook({ acusa: [nome] }),
    (r) => hookBloqueou(r) && r.resposta.reason.includes(`acusou: ${nome}`),
  ]),
  [
    'na segunda tentativa libera, mas avisa o usuario',
    () => rodarHook({ acusa: ['mypy'], segundaTentativa: true }),
    (r) => !hookBloqueou(r) && /continuam acusando/.test(r.resposta?.systemMessage ?? ''),
  ],
  [
    'na segunda tentativa limpa, sai calado',
    () => rodarHook({ segundaTentativa: true }),
    (r) => r.resposta === null && r.codigo === 0,
  ],
  [
    'fora de projeto com pyproject.toml, sai calado sem chamar o uv',
    () => rodarHook({ pasta: pastaSemProjeto, acusa: ['mypy'] }),
    (r) => r.resposta === null && r.codigo === 0 && !r.chamouUv,
  ],
  [
    'working tree sem mudanca, sai calado sem chamar o uv',
    () => rodarHook({ pasta: pastaComGit, acusa: ['mypy'] }),
    (r) => r.resposta === null && r.codigo === 0 && !r.chamouUv,
  ],
  [
    'working tree com mudanca, confere e bloqueia',
    () => {
      fs.writeFileSync(path.join(pastaComGit, 'novo.py'), '');
      const r = rodarHook({ pasta: pastaComGit, acusa: ['mypy'] });
      fs.rmSync(path.join(pastaComGit, 'novo.py'));
      return r;
    },
    (r) => hookBloqueou(r) && r.chamouUv,
  ],
  [
    'ferramenta ausente no projeto nao bloqueia, avisa numa linha',
    () => rodarHook({ ausente: CONFERENCIAS }),
    (r) => !hookBloqueou(r) && /pulada .*: ruff check, ruff format --check, mypy, lint-imports\.$/.test(r.resposta?.systemMessage ?? ''),
  ],
  [
    'ferramenta ausente e outra acusando, bloqueia pela que acusa e cita a pulada',
    () => rodarHook({ ausente: ['mypy'], acusa: ['ruff check'] }),
    (r) => hookBloqueou(r) && r.resposta.reason.includes('acusou: ruff check') && /pulada .*: mypy\./.test(r.resposta.reason),
  ],
  [
    'quando o uv nao roda, bloqueia dizendo isso',
    () => rodarHook({ semUv: true }),
    (r) => hookBloqueou(r) && /nao rodou .*O uv esta no PATH\?/.test(r.resposta.reason),
  ],
  [
    'corta a saida longa demais',
    () => rodarHook({ acusa: ['mypy'], saida: 'x'.repeat(5000) }),
    (r) => hookBloqueou(r) && r.resposta.reason.endsWith('[...]'),
  ],
];

let falhas = 0;
for (const [descricao, rodarCaso, resultadoCerto] of CASOS) {
  const r = rodarCaso();
  if (!resultadoCerto(r)) {
    falhas += 1;
    console.log(`FALHOU  ${descricao}\n        ${JSON.stringify(r)}`);
  }
}
for (const pasta of [pastaComProjeto, pastaSemProjeto, pastaSemUv, pastaComGit]) fs.rmSync(pasta, { recursive: true });
console.log(`${CASOS.length - falhas} de ${CASOS.length} casos certos`);
process.exit(falhas ? 1 : 0);
