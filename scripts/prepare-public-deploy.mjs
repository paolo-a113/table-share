import { readFile, writeFile } from 'node:fs/promises';

const databaseId = process.argv[2];
if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(databaseId ?? '') || databaseId === '00000000-0000-4000-8000-000000000000') {
  console.error('Usage: node scripts/prepare-public-deploy.mjs YOUR_D1_DATABASE_ID');
  process.exit(1);
}
const config = JSON.parse(await readFile(new URL('../dist/server/wrangler.json', import.meta.url), 'utf8'));
config.name = 'table-share';
config.workers_dev = true;
config.d1_databases = [{ binding: 'DB', database_name: 'table-share', database_id: databaseId, migrations_dir: '../../drizzle' }];
await writeFile(new URL('../dist/server/wrangler.public.json', import.meta.url), JSON.stringify(config, null, 2) + '\n');
console.log('Prepared dist/server/wrangler.public.json. Apply remote migrations, then deploy using this config.');
