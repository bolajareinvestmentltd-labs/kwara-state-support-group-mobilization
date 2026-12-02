import { AsyncLocalStorage } from "node:async_hooks";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool, types } = pg;
const backendDir = path.dirname(fileURLToPath(import.meta.url));
const databaseUrl = String(process.env.DATABASE_URL || "").trim();
const migrationDatabaseUrl = String(
  process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL_UNPOOLED || databaseUrl
).trim();

if (!databaseUrl) {
  throw new Error("Set DATABASE_URL to the managed PostgreSQL connection string before starting the API.");
}

const localHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
function connectionOptions(value, variableName) {
  let connectionUrl;
  try {
    connectionUrl = new URL(value);
    if (!["postgres:", "postgresql:"].includes(connectionUrl.protocol)) throw new Error();
  } catch {
    throw new Error(`${variableName} must be a valid PostgreSQL connection URL.`);
  }

  const sslMode = connectionUrl.searchParams.get("sslmode");
  connectionUrl.searchParams.delete("sslmode");
  connectionUrl.searchParams.delete("channel_binding");
  const isLocalDatabase = localHosts.has(connectionUrl.hostname);
  if (sslMode === "disable" && !isLocalDatabase) {
    throw new Error(`TLS cannot be disabled for a remote database in ${variableName}.`);
  }
  return {
    connectionString: connectionUrl.toString(),
    ssl: isLocalDatabase && (!sslMode || sslMode === "disable")
      ? false
      : { rejectUnauthorized: true }
  };
}
const poolSize = Number(process.env.PG_POOL_MAX || 10);
if (!Number.isInteger(poolSize) || poolSize < 1 || poolSize > 20) {
  throw new Error("PG_POOL_MAX must be an integer between 1 and 20.");
}

types.setTypeParser(20, (value) => Number(value));

const appConnection = connectionOptions(databaseUrl, "DATABASE_URL");
const migrationConnection = connectionOptions(migrationDatabaseUrl, "DATABASE_URL_UNPOOLED or MIGRATION_DATABASE_URL");
if (migrationConnection.connectionString === appConnection.connectionString &&
    new URL(migrationConnection.connectionString).hostname.includes("-pooler")) {
  throw new Error("Set DATABASE_URL_UNPOOLED (or MIGRATION_DATABASE_URL) to Neon’s direct, non-pooled connection for schema migrations.");
}

export const pool = new Pool({
  ...appConnection,
  max: poolSize,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});
const migrationPool = migrationConnection.connectionString === appConnection.connectionString
  ? pool
  : new Pool({
    ...migrationConnection,
    max: 1,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
  });

pool.on("error", (error) => {
  console.error("Unexpected idle PostgreSQL client error.", error);
});
if (migrationPool !== pool) {
  migrationPool.on("error", (error) => {
    console.error("Unexpected idle PostgreSQL migration client error.", error);
  });
}

const transactionContext = new AsyncLocalStorage();

export function query(text, values = []) {
  const executor = transactionContext.getStore() || pool;
  return executor.query(text, values);
}

export async function one(text, values = []) {
  const result = await query(text, values);
  return result.rows[0] || null;
}

export async function many(text, values = []) {
  const result = await query(text, values);
  return result.rows;
}

export async function execute(text, values = []) {
  const result = await query(text, values);
  return result.rowCount || 0;
}

export async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await transactionContext.run(client, work);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("PostgreSQL transaction rollback failed.", rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function migrateDatabase() {
  const client = await migrationPool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const files = (await readdir(path.join(backendDir, "migrations")))
      .filter((name) => /^\d+_[a-z0-9_-]+\.sql$/i.test(name))
      .sort();
    if (files.length === 0) throw new Error("No PostgreSQL database migrations were found.");

    for (const version of files) {
      await client.query("BEGIN");
      try {
        await client.query("SELECT pg_advisory_xact_lock($1)", [73291841]);
        const applied = await client.query("SELECT 1 FROM schema_migrations WHERE version = $1", [version]);
        if (applied.rowCount === 0) {
          const migration = await readFile(path.join(backendDir, "migrations", version), "utf8");
          await client.query(migration);
          await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [version]);
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch((rollbackError) => {
          console.error("PostgreSQL migration rollback failed.", rollbackError);
        });
        throw error;
      }
    }
  } finally {
    client.release();
  }
}
