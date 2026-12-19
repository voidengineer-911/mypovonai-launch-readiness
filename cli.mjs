#!/usr/bin/env node
import { open } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { evaluateJourney } from './modules/journey.mjs';
import { renderReport } from './modules/report.mjs';
import { compareReleases } from './modules/compare.mjs';

const usage = `My POV on AI · Local launch-readiness kit
  node cli.mjs journey OBSERVATIONS.json
  node cli.mjs report REPORT.json [--locale en|ar]
  node cli.mjs compare BEFORE.json AFTER.json
All inputs must be local JSON files. Output goes to stdout. No network, login, or payment.
`;
const ceiling = 8 * 1024 * 1024;

async function readLocal(path) {
  if (!path || /^[a-z][a-z0-9+.-]*:\/\//i.test(path)) throw new TypeError('Expected a local JSON file');
  const h = await open(path, 'r');
  try {
    const stats = await h.stat();
    if (!stats.isFile() || stats.size > ceiling) throw new TypeError('Expected a regular JSON file smaller than 8 MiB');
    const bytes = Buffer.alloc(Math.min(stats.size + 1, ceiling + 1));
    const { bytesRead } = await h.read(bytes, 0, bytes.length, 0);
    if (bytesRead > ceiling || bytesRead !== stats.size) throw new TypeError('Invalid or changing JSON input');
    try { return JSON.parse(bytes.subarray(0,bytesRead).toString('utf8')); }
    catch { throw new TypeError('Could not parse the local JSON input'); }
  } finally { await h.close(); }
}
const json = x => JSON.stringify(x,null,2) + '\n';
async function main(argv) {
  const { values, positionals } = parseArgs({ args: argv, options: { locale: {type:'string'}, help:{type:'boolean',short:'h'} }, allowPositionals: true });
  if (values.help || !positionals.length) return usage;
  const [command,...files] = positionals;
  if (values.locale && command !== 'report') throw new TypeError('--locale applies only to the HTML report');
  if (command === 'journey' && files.length === 1) return json(evaluateJourney(await readLocal(files[0])));
  if (command === 'report' && files.length === 1) return renderReport(await readLocal(files[0]), {locale: values.locale ?? 'en'});
  if (command === 'compare' && files.length === 2) return json(compareReleases(await readLocal(files[0]), await readLocal(files[1])));
  throw new TypeError('Unknown command or wrong number of files; use --help');
}
try { process.stdout.write(await main(process.argv.slice(2))); }
catch (e) {
  // Avoid echoing files, content, paths or inputs that could contain user information.
  const m = e?.code === 'ENOENT' || e?.code === 'EACCES' || e?.code === 'EISDIR' ? 'Could not read the local input file' : e?.message;
  process.stderr.write('Launch readiness: ' + (m ?? 'Unable to complete command') + '\n');
  process.exitCode = 1;
}
