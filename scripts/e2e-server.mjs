// Starts a disposable full-stack server for browser tests:
// fresh SQLite DB → prisma db push → seed → Express serving the built frontend (dist/) + /api.
// Used by playwright.config.js (run `npm run build` first; the config does it for you).
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const dir = mkdtempSync(join(tmpdir(), 'luma-e2e-'));
const db = join(dir, 'e2e.db').replaceAll('\\', '/');
writeFileSync(db, '');
process.env.DATABASE_URL = 'file:' + db;
process.env.UPLOAD_DIR = join(dir, 'uploads');
process.env.NODE_ENV = process.env.NODE_ENV || 'development';
process.env.PORT = process.env.PORT || '5180';

const prisma = resolve('node_modules/prisma/build/index.js');
for (const args of [
  [prisma, 'db', 'push', '--schema=src/backend/prisma/schema.prisma', '--skip-generate'],
  ['src/backend/seed.js'],
]) {
  const r = spawnSync(process.execPath, args, { stdio: 'inherit', env: process.env });
  if (r.status !== 0) process.exit(r.status || 1);
}
await import('../src/backend/server.js');
