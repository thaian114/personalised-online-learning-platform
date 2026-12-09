// Production entry point (Docker / Render / Railway):
// 1. apply the Prisma schema to the database (non-destructive `db push`)
// 2. seed demo data only when the database has no users yet
// 3. start Express (API + built frontend)
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const prismaCli = resolve('node_modules/prisma/build/index.js');
const push = spawnSync(
  process.execPath,
  [prismaCli, 'db', 'push', '--schema=src/backend/prisma/schema.prisma', '--skip-generate'],
  { stdio: 'inherit', env: process.env },
);
if (push.status !== 0) {
  console.error('prisma db push failed — check DATABASE_URL');
  process.exit(push.status || 1);
}

const { default: prisma } = await import('../src/backend/db/prisma.js');
const users = await prisma.user.count();
await prisma.$disconnect();
if (users === 0 || process.env.FORCE_SEED === 'true') {
  console.log('Empty database → seeding demo data');
  const seed = spawnSync(process.execPath, ['src/backend/seed.js'], { stdio: 'inherit', env: process.env });
  if (seed.status !== 0) process.exit(seed.status || 1);
}

await import('../src/backend/server.js');
