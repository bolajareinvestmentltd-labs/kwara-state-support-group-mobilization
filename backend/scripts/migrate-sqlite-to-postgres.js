import "dotenv/config";
import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import path from "node:path";
import { execute, migrateDatabase, pool, query, transaction } from "../database.js";

const sourcePath = path.resolve(process.env.SOURCE_SQLITE_PATH || "./data/support-group.sqlite");
const sourceTables = [
  "districts",
  "lgas",
  "wards",
  "polling_units",
  "users",
  "groups",
  "members",
  "adverts",
  "member_id_counters"
];
const targetTables = [...sourceTables, "sessions", "password_reset_tokens"];
const identityTables = ["districts", "lgas", "wards", "polling_units"];
let source;

try {
  if (!existsSync(sourcePath)) {
    throw new Error(`SQLite source database was not found at ${sourcePath}. Set SOURCE_SQLITE_PATH if it is elsewhere.`);
  }
  await migrateDatabase();
  source = new DatabaseSync(sourcePath);
  const sourceTablesFound = new Set(source.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((row) => row.name));
  for (const table of sourceTables) {
    if (!sourceTablesFound.has(table)) throw new Error(`The SQLite source is missing the required table "${table}".`);
  }

  const targetCounts = await Promise.all(targetTables.map(async (table) => {
    const result = await query(`SELECT COUNT(*) AS count FROM ${table}`);
    return { table, count: Number(result.rows[0].count) };
  }));
  const populated = targetCounts.filter((item) => item.count > 0);
  if (populated.length) {
    throw new Error(`Refusing to import into a non-empty PostgreSQL database (${populated.map((item) => item.table).join(", ")}). Back up and review the target before retrying.`);
  }

  const sourceColumns = new Map(sourceTables.map((table) => [
    table,
    new Set(source.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name))
  ]));
  const importedCounts = {};

  await transaction(async () => {
    for (const table of sourceTables) {
      const columns = [...sourceColumns.get(table)];
      const count = Number(source.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count);
      importedCounts[table] = count;
      const batchSize = 300;
      for (let offset = 0; offset < count; offset += batchSize) {
        const batch = source.prepare(
          `SELECT ${columns.join(", ")} FROM ${table} LIMIT ? OFFSET ?`
        ).all(batchSize, offset);
        const values = [];
        const valueRows = batch.map((row) => {
          const placeholders = columns.map((column) => {
            values.push(row[column] ?? null);
            return `$${values.length}`;
          });
          return `(${placeholders.join(", ")})`;
        });
        await execute(
          `INSERT INTO ${table} (${columns.join(", ")}) VALUES ${valueRows.join(", ")}`,
          values
        );
      }
    }

    if (sourceTablesFound.has("hierarchy_metadata")) {
      const metadata = source.prepare("SELECT authoritative FROM hierarchy_metadata WHERE id = 1").get();
      if (metadata) {
        await execute("UPDATE hierarchy_metadata SET authoritative = $1 WHERE id = 1", [metadata.authoritative ? 1 : 0]);
      }
    }

    for (const table of identityTables) {
      await query(
        `SELECT setval(pg_get_serial_sequence($1, 'id'), GREATEST(COALESCE(MAX(id), 1), 1), COUNT(*) > 0) FROM ${table}`,
        [table]
      );
    }
  });

  console.log("SQLite records imported successfully. Existing sessions and password-reset links were not copied; users must sign in again.");
  for (const [table, count] of Object.entries(importedCounts)) console.log(`${table}: ${count}`);
} finally {
  source?.close();
  await pool.end();
}
