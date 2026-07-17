#!/usr/bin/env node
require('dotenv').config({ path: '.env.local' });

const { spawn } = require('child_process');
const path = require('path');

// Para Turso (libSQL), usar migrate deploy
// Para local dev (better-sqlite3), usar db push
const useTurso = !!process.env.TURSO_DATABASE_URL;

const cmd = useTurso ? 'migrate' : 'db';
const args = useTurso ? ['deploy'] : ['push'];

console.log(`[sync-db] Usando: prisma ${cmd} ${args.join(' ')}`);
console.log(`[sync-db] Base de datos: ${useTurso ? 'Turso (libSQL)' : 'dev.db (local)'}`);

const proc = spawn('pnpm', ['exec', 'prisma', cmd, ...args], {
  stdio: 'inherit',
  cwd: path.dirname(__dirname),
});

proc.on('exit', (code) => {
  process.exit(code);
});
