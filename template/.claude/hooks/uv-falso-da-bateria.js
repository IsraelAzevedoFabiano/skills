#!/usr/bin/env node
// Duble do uv para a bateria do hook lint-e-tipos-antes-de-terminar.js.
//
// Recebe os mesmos argumentos que o hook passaria ao uv (`run ruff check ...`). Acusa, com saida e
// codigo 1, a conferencia cujo comando comeca por um dos nomes em UV_FALSO_ACUSA (separados por
// virgula, como `ruff check,mypy`); as outras saem limpas. Cada chamada fica anotada em
// UV_FALSO_CHAMADAS, para a bateria saber se o hook chegou a chamar o uv. A conferencia cujo comando
// comeca por um dos nomes em UV_FALSO_AUSENTE responde como o uv quando o programa nao esta no
// ambiente do projeto.

const fs = require('fs');

const comando = process.argv.slice(3).join(' ');
if (process.env.UV_FALSO_CHAMADAS) fs.appendFileSync(process.env.UV_FALSO_CHAMADAS, `${comando}\n`);

const ausente = (process.env.UV_FALSO_AUSENTE || '').split(',').filter(Boolean);
if (ausente.some((nome) => comando.startsWith(nome))) {
  process.stderr.write(`error: Failed to spawn: \`${process.argv[3]}\`\n  cause: program not found\n`);
  process.exit(2);
}

const acusa = (process.env.UV_FALSO_ACUSA || '').split(',').filter(Boolean);
if (acusa.some((nome) => comando.startsWith(nome))) {
  process.stdout.write(`${process.env.UV_FALSO_SAIDA || 'acusou'}: ${comando}\n`);
  process.exit(1);
}
