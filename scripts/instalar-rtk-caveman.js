#!/usr/bin/env node
// Instala rtk e caveman, obrigatorios nesta maquina. Roda no init-project.
//
// Uso:  node scripts/instalar-rtk-caveman.js
//
//   rtk      edicao rtk-oss (rtk-ai/rtk, Apache-2.0; nunca rtk-proxy nem a BUSL), versao fixada,
//            binario baixado so se passar no SHA-256 fixado abaixo (de checksums.txt do release).
//            Vai para ~/.local/bin; depois `rtk init -g --auto-patch` poe o hook nativo do
//            Claude Code e do Codex. Telemetria fica desligada (padrao do rtk-oss).
//   caveman  plugin `caveman` do Claude Code (JuliusBrussee/caveman), escopo user.
//            Codex e Antigravity nao tem passo automatico confiavel: ver README, "Instalacao".
//
// Idempotente: rtk ja instalado nao e baixado de novo; o init e o plugin podem repetir.
// Para subir de versao: troque VERSAO e os SHA-256 pelos do checksums.txt do release novo.
// SKILLS_SEM_RTK_CAVEMAN=1 pula tudo (so a bateria de teste do init-project usa).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const VERSAO = 'v1.3.0';
const ATIVOS = {
  'win32-x64': ['rtk-oss-x86_64-pc-windows-msvc.zip', 'dafffdafcaf7213a5ce125e5d1ffe17207ce93bbb7b69214199b0bef11dc1341'],
  'linux-x64': ['rtk-oss-x86_64-unknown-linux-musl.tar.gz', 'e24a74d05cc66fe7e4eaa31421198314bbb68ad434570141808c58ee2bf4035a'],
  'linux-arm64': ['rtk-oss-aarch64-unknown-linux-musl.tar.gz', '432098dc93120f5645c6e69c7b2b5bbd50f754fd0139fcac4faa35dcdd71b68e'],
  'darwin-x64': ['rtk-oss-x86_64-apple-darwin.tar.gz', 'ba587b28643cdb883985b9546a8c919ca115f443c18d423549276f3211ae9fcb'],
  'darwin-arm64': ['rtk-oss-aarch64-apple-darwin.tar.gz', 'a6c8188d84e0f412418748febb2fe9ae819bf79974d7822384b072a7f9de10fc'],
};

const exe = process.platform === 'win32' ? '.exe' : '';
const binDir = path.join(os.homedir(), '.local', 'bin');
const rtkBin = path.join(binDir, 'rtk' + exe);

function rodar(cmd, args) {
  // shell so no Windows, onde claude e .cmd/.exe resolvidos pelo PATHEXT.
  return spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' }).status === 0;
}
function existe(cmd) {
  return spawnSync(cmd, ['--version'], { stdio: 'ignore', shell: process.platform === 'win32' }).status === 0;
}
function falhar(msg) {
  console.error('erro: ' + msg);
  process.exit(1);
}

function achar(dir, nome) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      const r = achar(p, nome);
      if (r) return r;
    } else if (e.name === nome) return p;
  }
  return null;
}

async function instalarRtk() {
  const ja = fs.existsSync(rtkBin) ? rtkBin : existe('rtk') ? 'rtk' : null;
  if (ja) {
    console.log(`rtk ja instalado (${ja}); nao baixo de novo.`);
    return ja;
  }
  const ativo = ATIVOS[`${process.platform}-${process.arch}`];
  if (!ativo) falhar(`sem binario rtk-oss para ${process.platform}-${process.arch}; instale a mao (README, "Instalacao").`);
  const [arquivo, sha] = ativo;
  const url = `https://github.com/rtk-ai/rtk/releases/download/${VERSAO}/${arquivo}`;
  console.log(`==> baixando ${url}`);
  const res = await fetch(url);
  if (!res.ok) falhar(`download falhou: HTTP ${res.status}`);
  const dados = Buffer.from(await res.arrayBuffer());
  const obtido = crypto.createHash('sha256').update(dados).digest('hex');
  if (obtido !== sha) falhar(`SHA-256 de ${arquivo} nao confere (esperado ${sha}, obtido ${obtido}). Nada foi instalado.`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rtk-oss-'));
  try {
    const pacote = path.join(tmp, arquivo);
    fs.writeFileSync(pacote, dados);
    // O tar do Windows 10+ (bsdtar) tambem le zip.
    if (!rodar('tar', ['-xf', pacote, '-C', tmp])) falhar('nao consegui extrair o pacote do rtk.');
    const extraido = achar(tmp, 'rtk' + exe);
    if (!extraido) falhar('o pacote nao trouxe o binario rtk.');
    fs.mkdirSync(binDir, { recursive: true });
    fs.copyFileSync(extraido, rtkBin);
    fs.chmodSync(rtkBin, 0o755);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log(`rtk instalado em ${rtkBin}`);
  return rtkBin;
}

function instalarCaveman() {
  if (!existe('claude')) falhar('Claude CLI ausente: o caveman e obrigatorio. Instale o claude e rode de novo.');
  const ok =
    rodar('claude', ['plugin', 'marketplace', 'add', 'JuliusBrussee/caveman']) &&
    rodar('claude', ['plugin', 'install', 'caveman@caveman', '--scope', 'user']);
  if (!ok) falhar('instalacao do plugin caveman falhou.');
}

async function main() {
  if (process.env.SKILLS_SEM_RTK_CAVEMAN === '1') {
    console.log('rtk e caveman pulados (SKILLS_SEM_RTK_CAVEMAN=1).');
    return;
  }
  const rtk = await instalarRtk();
  // Repetir o init e seguro: ele so reaplica o hook.
  if (!rodar(rtk, ['init', '-g', '--auto-patch'])) falhar('rtk init -g --auto-patch falhou.');
  if (!(process.env.PATH || '').split(path.delimiter).includes(binDir)) {
    console.log(`aviso: ${binDir} nao esta no PATH; ponha la para o hook achar o rtk.`);
  }
  instalarCaveman();
  console.log('Manual: caveman no Codex e no Antigravity (README, "Instalacao"). Reinicie as sessoes.');
}

main();
