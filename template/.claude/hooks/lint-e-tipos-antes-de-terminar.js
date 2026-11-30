#!/usr/bin/env node
// Hook Stop e SubagentStop: o agente nao termina o trabalho com lint, formato, tipos ou contratos de
// importacao acusando.
//
// Projeto Python com uv. Roda ruff check, ruff format --check, mypy e lint-imports na pasta em que
// o agente trabalhou. Se alguma acusar, devolve "block" com a saida: o agente volta, corrige e tenta terminar de novo. Na segunda tentativa
// seguida (stop_hook_active), deixa terminar, para nao prender o agente num laco, mas avisa o
// usuario de que a conferencia continua vermelha.
// A suite (pytest) fica de fora por ser lenta; quem garante a suite e a esteira.
// Instalado por scripts/aplicar-lint.js, so no escopo do projeto.
//
// Nao barra o que nao e lint sujo:
// - working tree igual ao HEAD (git status vazio): a sessao nao mudou nada, nao ha o que conferir;
// - ferramenta ausente no ambiente do projeto (o uv responde "Failed to spawn ... program not
//   found", como num worktree cortado de um commit sem ela no grupo dev): pula essa conferencia e
//   avisa numa linha.
//
// Entrada: JSON do hook em stdin. Saida: JSON de block ou de aviso, ou nada (libera).
// Sem dependencia externa; roda no node do ambiente.
// Bateria: node .claude/hooks/test-lint-e-tipos-antes-de-terminar.js

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const CONFERENCIAS = [
  ['ruff check', ['run', 'ruff', 'check', '--output-format', 'concise']],
  ['ruff format --check', ['run', 'ruff', 'format', '--check']],
  ['mypy', ['run', 'mypy']],
  ['lint-imports', ['run', 'lint-imports', '--no-logo']],
];
const LIMITE_DA_SAIDA = 4000;
// A bateria troca o uv por um duble em node (uv-falso-da-bateria.js); fora dela, e o uv do PATH.
const CAMINHO_DO_UV_FALSO = process.env.LINT_E_TIPOS_UV_FALSO;
// A linha de erro do uv quando o programa pedido nao existe no ambiente do projeto ("Failed to
// spawn: `ruff`", seguida de "program not found"). Ancorada no inicio da linha, para um texto
// parecido no meio da saida de uma conferencia nao esconder lint sujo.
const FERRAMENTA_AUSENTE = /^error: Failed to spawn: /m;

function lerEntrada() {
  try {
    return JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
}

// true so quando o git confirma que nada mudou em relacao ao HEAD, nem arquivo novo. Sem git, fora
// de repositorio ou com erro, nao da para afirmar, e o hook confere como sempre.
function workingTreeSemMudanca(pasta) {
  const r = spawnSync('git', ['status', '--porcelain'], { cwd: pasta, encoding: 'utf8' });
  return !r.error && r.status === 0 && r.stdout.trim() === '';
}

function conferir(pasta) {
  const falhas = [];
  const puladas = [];
  for (const [nome, argumentos] of CONFERENCIAS) {
    const r = CAMINHO_DO_UV_FALSO
      ? spawnSync(process.execPath, [CAMINHO_DO_UV_FALSO, ...argumentos], { cwd: pasta, encoding: 'utf8' })
      : spawnSync('uv', argumentos, { cwd: pasta, encoding: 'utf8' });
    const saida = `${r.stdout || ''}${r.stderr || ''}`.trim();
    if (r.error) {
      falhas.push(`${nome}: nao rodou (${r.error.code || r.error.message}). O uv esta no PATH?`);
    } else if (r.status !== 0 && FERRAMENTA_AUSENTE.test(saida)) {
      puladas.push(nome);
    } else if (r.status !== 0) {
      falhas.push(`${nome}:\n${saida}`);
    }
  }
  return { falhas, puladas };
}

const entrada = lerEntrada();
const pasta = entrada.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();

// Fora de um projeto Python deste repositorio nao ha o que conferir.
if (!fs.existsSync(path.join(pasta, 'pyproject.toml'))) process.exit(0);
if (workingTreeSemMudanca(pasta)) process.exit(0);

const { falhas, puladas } = conferir(pasta);
const avisoDasPuladas = puladas.length
  ? `Conferencia pulada por falta da ferramenta no ambiente do projeto (uv sync?): ${puladas.join(', ')}.`
  : '';

if (falhas.length === 0) {
  if (avisoDasPuladas) process.stdout.write(JSON.stringify({ systemMessage: avisoDasPuladas }));
  process.exit(0);
}

let relatorio = falhas.join('\n\n');
if (relatorio.length > LIMITE_DA_SAIDA) relatorio = `${relatorio.slice(0, LIMITE_DA_SAIDA)}\n[...]`;
if (avisoDasPuladas) relatorio = `${avisoDasPuladas}\n\n${relatorio}`;

if (entrada.stop_hook_active) {
  process.stdout.write(JSON.stringify({
    systemMessage: `Lint, formato ou tipos continuam acusando em ${pasta}; o agente terminou assim mesmo.`,
  }));
} else {
  process.stdout.write(JSON.stringify({
    decision: 'block',
    reason:
      'Antes de terminar, deixe lint, formato e tipos limpos. ' +
      '`uv run ruff check --fix` e `uv run ruff format` corrigem o mecanico; o resto e a mao.\n\n' +
      relatorio,
  }));
}
