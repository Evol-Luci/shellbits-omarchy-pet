#!/usr/bin/env node
/**
 * Pairs the ShellBits phone app with this computer:
 *
 *   node pair-phone.mjs            shows a code that works once, for ten minutes
 *   node pair-phone.mjs list       shows the paired phones
 *   node pair-phone.mjs remove ID  makes a phone's key stop working
 *
 * The panel does the same under Settings. This changes nothing in Tailscale: it
 * shows the command for that instead.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// In the installed plugin the compiled files are in engine/, in the source folder in dist/
const engine = [path.join(here, '../engine'), path.join(here, '../../dist')].find((dir) => fs.existsSync(path.join(dir, 'utils/apiKey.js')));
if (!engine) stop('The compiled ShellBits files are missing. In the source folder, run: npm run build');
if (!process.env.BUDDY_DATA_DIR) process.env.SHELLBITS_USE_USER_DATA = '1';
const { askDaemon } = await import(path.join(engine, 'utils/apiKey.js'));

const [command = 'pair', id = ''] = process.argv.slice(2);
if (command === 'pair') await pair();
else if (command === 'list') showPhones((await ask('list')).phones);
else if (command === 'remove') {
  const answer = await ask('remove', { id });
  console.log(answer.ok ? 'Removed. That phone can no longer connect.' : 'No phone has that ID.');
  showPhones(answer.phones);
} else stop('Usage: node pair-phone.mjs [pair | list | remove ID]');

async function pair() {
  const { ok, code, msg, command: serve, tailnet, address, qr } = await ask('pair');
  if (!ok) stop(msg);
  if (tailnet.open) console.log('\n1. Tailscale already lets your phone reach ShellBits.\n');
  else console.log(`\n1. Let your phone reach ShellBits. You need this once:\n\n     ${serve}\n`);
  if (!tailnet.name) console.log('   Tailscale did not answer. Connect it, then run this again for a code to scan.\n');
  console.log(`2. Open ShellBits on the phone and choose "PC"${qr ? ', then scan this' : ' and type'}:\n`);
  if (qr) console.log(`${picture(qr)}\n\n   Or type:\n`);
  console.log(`     Address  ${address ?? 'YOUR-PC.YOUR-TAILNET.ts.net:8440'}\n     Code     ${code}\n\nThe code works once, for ten minutes.\n`);
}

async function ask(what, body = {}) {
  let answer = null;
  try {
    answer = await askDaemon(process.env.SHELLBITS_PORT || 40440, `/api/phone/${what}`, body, 5000);
  } catch { /* not running */ }
  if (!answer) stop('ShellBits is not running on this computer.');
  let parsed = null;
  try { parsed = JSON.parse(answer.text); } catch { /* an older version */ }
  if (!parsed || parsed.error === 'Not Found') stop('The running ShellBits is too old for the phone app. Update it, then run: omarchy restart shell');
  return parsed;
}

/** Two rows of the code in each line, light on dark blocks, with the border that scanners need. */
function picture(rows) {
  const at = (x, y) => rows[y]?.[x] === '1';
  const lines = [];
  for (let y = -2; y < rows.length + 2; y += 2) {
    let line = '   \x1b[30;107m';
    for (let x = -2; x < rows.length + 2; x++) line += [' ', '\u2584', '\u2580', '\u2588'][(at(x, y) ? 2 : 0) + (at(x, y + 1) ? 1 : 0)];
    lines.push(`${line}\x1b[0m`);
  }
  return lines.join('\n');
}

function showPhones(phones = []) {
  if (!phones.length) console.log('No phones are paired.');
  for (const p of phones) console.log(`${p.id}  ${p.name}  paired ${new Date(p.pairedAt).toLocaleDateString()}`);
}

function stop(message) {
  console.error(message);
  process.exit(1);
}
