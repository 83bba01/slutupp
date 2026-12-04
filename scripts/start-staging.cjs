const { fork, spawnSync } = require('node:child_process');
const { existsSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const runtime = join(__dirname, 'migration-runtime');
const marker = join(runtime, '.deployed');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing in the staging app.');
}

if (!existsSync(marker)) {
  const result = spawnSync(process.execPath, [
    join(runtime, 'node_modules/prisma/build/index.js'), 'migrate', 'deploy',
  ], {
    cwd: runtime,
    encoding: 'utf8',
    timeout: 45_000,
  });

  if (result.status !== 0) {
    const code = (result.stderr ?? '').match(/\bP\d{4}\b/)?.[0];
    throw new Error(`Staging database migration failed (${code ?? result.error?.code ?? 'unknown error'}).`);
  }

  writeFileSync(marker, '');
}

process.env.SLUTUPP_STAGING = '1';
process.env.STAGING_SMOKE_KEY_PATH = join(__dirname, '.smoke-key');
function startPdfWorker() {
  const worker = fork(join(__dirname, 'signature-pdf-worker.cjs'), {
    env: { ...process.env, NODE_PATH: join(runtime, 'node_modules') },
  });
  worker.on('error', () => console.error('Could not start the signature PDF worker.'));
  worker.once('exit', () => setTimeout(startPdfWorker, 10000).unref());
}

startPdfWorker();
require('./server.js');
