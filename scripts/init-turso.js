#!/usr/bin/env node

const { createClient } = require('@libsql/client');

const client = createClient({
  url: process.env.TURSO_DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

const schema = `
CREATE TABLE IF NOT EXISTS "Rate" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "pair" TEXT NOT NULL DEFAULT 'USD/PEN',
  "rate" REAL NOT NULL,
  "fetchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "Rate_pair_fetchedAt_idx" ON "Rate"("pair", "fetchedAt");
`;

async function init() {
  try {
    console.log('[init-turso] Creando tablas en Turso...');

    for (const statement of schema.trim().split(';')) {
      if (statement.trim()) {
        await client.execute(statement.trim());
      }
    }

    console.log('[init-turso] ✓ Tablas creadas/verificadas en Turso');
    process.exit(0);
  } catch (error) {
    console.error('[init-turso] ✗ Error:', error.message);
    process.exit(1);
  }
}

init();
