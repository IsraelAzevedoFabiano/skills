#!/usr/bin/env node
// Instala a conferencia de lint e tipos antes de terminar (.claude/hooks/lint-e-tipos-antes-de-terminar.js)
// neste projeto, em Stop e SubagentStop. Idempotente: rodar de novo nao duplica nada, e hook ou regra
// que o projeto ja tem fica onde esta.
//
// Uso:  node scripts/aplicar-lint.js
//
// So no escopo do projeto, de proposito: as ferramentas (ruff, mypy, lint-imports) sao do projeto.
// Fora de projeto Python (sem pyproject.toml) o hook sai calado. Chamado por
// scripts/setup-metodologia.(sh|ps1).

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const HOOK = path.join(RAIZ, '.claude', 'hooks', 'lint-e-tipos-antes-de-terminar.js');
const SETTINGS = path.join(RAIZ, '.claude', 'settings.json');
const EVENTOS = ['Stop', 'SubagentStop'];

// Mesmo achado do aplicar-blindagem: o shell do hook nem sempre tem node no PATH.
const NODE_RESERVA = fs.realpathSync(process.execPath).replace(/\\/g, '/');

// Como o portao do ciclo, libera quando nao roda: prender o fim do turno por falta de node seria
// pior do que deixar um passar sem conferencia.
function comandoDoHook() {
  const reserva = "'" + NODE_RESERVA.replace(/'/g, "'\\''") + "'";
  return 'N="$(command -v node || echo ' + reserva + ')"; "$N" "$CLAUDE_PROJECT_DIR/.claude/hooks/lint-e-tipos-antes-de-terminar.js" || exit 0';
}

if (!fs.existsSync(HOOK)) {
  console.error('erro: ' + HOOK + ' nao existe.');
  process.exit(1);
}

const s = fs.existsSync(SETTINGS) && fs.readFileSync(SETTINGS, 'utf8').trim()
  ? JSON.parse(fs.readFileSync(SETTINGS, 'utf8'))
  : {};
s.hooks = s.hooks || {};

console.log('==> lint e tipos antes de terminar');
for (const evento of EVENTOS) {
  s.hooks[evento] = s.hooks[evento] || [];
  const existentes = s.hooks[evento]
    .flatMap((g) => g.hooks || [])
    .filter((h) => String(h.command || '').includes('lint-e-tipos-antes-de-terminar.js'));
  existentes.forEach((h) => { h.command = comandoDoHook(); });
  if (existentes.length === 0) {
    s.hooks[evento].push({
      hooks: [{
        type: 'command',
        command: comandoDoHook(),
        shell: 'bash',
        timeout: 300,
        statusMessage: 'Conferindo lint, formato e tipos...',
      }],
    });
  }
  console.log('  ' + evento.padEnd(12) + ' ' + (existentes.length ? '(hook ja estava)' : '(hook instalado)'));
}

fs.mkdirSync(path.dirname(SETTINGS), { recursive: true });
fs.writeFileSync(SETTINGS, JSON.stringify(s, null, 2) + '\n');
console.log('  settings     ' + SETTINGS);
