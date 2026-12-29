// Local end-to-end test runner.
//
//   npm run build && npm run test:e2e            # every suite
//   npm run test:e2e -- finalize avatar          # only the named suites
//
// Each suite gets a fresh local D1 database and a local stand-in for Google sign-in,
// so nothing touches the live site. Needs Google Chrome (override with CHROME_PATH).
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startMockGoogle, CLIENT_SECRET } from './mock-google.mjs';
import { createContext } from './helpers.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const suitesDir = path.join(root, 'tests/e2e/suites');
const PORT = 8799, GOOGLE_PORT = 8798;
const base = `http://127.0.0.1:${PORT}`;

if (!existsSync(path.join(root, 'dist/server/wrangler.json'))) {
  console.error('No build found. Run `npm run build` first.');
  process.exit(1);
}
const wanted = process.argv.slice(2);
const suites = readdirSync(suitesDir).filter(f => f.endsWith('.mjs')).sort()
  .filter(f => !wanted.length || wanted.some(w => f.includes(w)));

const work = mkdtempSync(path.join(tmpdir(), 'table-share-e2e-'));
const config = JSON.parse(readFileSync(path.join(root, 'dist/server/wrangler.json'), 'utf8'));
config.main = path.join(root, 'dist/server/index.js');
config.assets.directory = path.join(root, 'dist/client');
config.d1_databases[0].migrations_dir = path.join(root, 'drizzle');
config.vars = { GOOGLE_AUTH_URL: `http://127.0.0.1:${GOOGLE_PORT}/auth`, GOOGLE_TOKEN_URL: `http://127.0.0.1:${GOOGLE_PORT}/token`, GOOGLE_CLIENT_SECRET: CLIENT_SECRET };
const configPath = path.join(work, 'wrangler.json');
writeFileSync(configPath, JSON.stringify(config));
const wrangler = path.join(root, 'node_modules/wrangler/bin/wrangler.js');

async function startServer() {
  const state = path.join(work, 'state');
  rmSync(state, { recursive: true, force: true });
  const migrate = spawnSync(process.execPath, [wrangler, 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', state, '--config', configPath], { cwd: root, encoding: 'utf8' });
  if (migrate.status !== 0) throw new Error('Migrations failed:\n' + migrate.stdout + migrate.stderr);
  const child = spawn(process.execPath, ['--import', './scripts/sites-env.mjs', wrangler, 'dev', '--config', configPath, '--local', '--persist-to', state, '--ip', '127.0.0.1', '--port', String(PORT), '--inspector-port', '0'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  child.stdout.on('data', d => (log += d));
  child.stderr.on('data', d => (log += d));
  for (let i = 0; i < 120; i++) {
    if (log.includes('Ready on')) return child;
    if (child.exitCode !== null) throw new Error('Server exited:\n' + log);
    await new Promise(r => setTimeout(r, 250));
  }
  child.kill();
  throw new Error('Server did not start:\n' + log);
}
const stop = child => new Promise(resolve => { if (child.exitCode !== null) return resolve(); child.once('exit', resolve); child.kill('SIGTERM'); });

const google = await startMockGoogle(GOOGLE_PORT);
let passed = 0, failed = 0;
const failures = [];
for (const file of suites) {
  const name = file.replace(/\.mjs$/, '');
  console.log(`\n▶ ${name}`);
  const server = await startServer();
  const ctx = createContext(base, (cond, message) => {
    console.log(`  ${cond ? '✓' : '✗'} ${message}`);
    if (cond) passed++; else { failed++; failures.push(`${name}: ${message}`); }
  });
  try {
    const suite = await import(path.join(suitesDir, file));
    await suite.default(ctx);
  } catch (e) {
    failed++;
    failures.push(`${name}: crashed: ${e.message.split('\n')[0]}`);
    console.log(`  ✗ crashed: ${e.message.split('\n')[0]}`);
  } finally {
    await ctx.close();
    await stop(server);
  }
}
google.close();
rmSync(work, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('\nFailures:\n  ' + failures.join('\n  ')); process.exit(1); }
