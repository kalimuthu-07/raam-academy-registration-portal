import path from "path";
import { DatabaseSync } from "node:sqlite";
import { Prisma, PrismaClient } from "@prisma/client";

// Copies every record from a SQLite backup into an empty PostgreSQL database.
// Usage: npm run db:copy-sqlite -- backups/<file>.db

const TABLES = ["Team", "Student", "Project", "Registration", "ProjectReservation", "AdminUser", "AuditLog"];

type Row = Record<string, unknown>;

function delegate(client: unknown, table: string) {
  const name = table[0].toLowerCase() + table.slice(1);
  return (client as Record<string, {
    count(): Promise<number>;
    createMany(args: { data: Row[] }): Promise<unknown>;
    findMany(args: { orderBy: { id: "asc" } }): Promise<Row[]>;
  }>)[name];
}

function readTable(db: DatabaseSync, table: string): Row[] {
  const model = Prisma.dmmf.datamodel.models.find((m) => m.name === table)!;
  const fields = model.fields.filter((f) => f.kind === "scalar");
  const rows = db.prepare(`SELECT * FROM "${table}" ORDER BY id`).all() as Row[];
  return rows.map((row) => {
    const out: Row = {};
    for (const field of fields) {
      const value = row[field.name];
      if (value === null || value === undefined) out[field.name] = null;
      else if (field.type === "DateTime") out[field.name] = new Date(value as number | string);
      else if (field.type === "Boolean") out[field.name] = Boolean(value);
      else out[field.name] = value;
    }
    return out;
  });
}

function normalize(rows: Row[], table: string) {
  const model = Prisma.dmmf.datamodel.models.find((m) => m.name === table)!;
  const names = model.fields.filter((f) => f.kind === "scalar").map((f) => f.name);
  return rows
    .map((row) => JSON.stringify(names.map((n) => row[n] ?? null)))
    .sort()
    .join("\n");
}

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("Provide the path to the SQLite backup file.");

  const sqlite = new DatabaseSync(path.resolve(file), { readOnly: true });
  const data = new Map(TABLES.map((t) => [t, readTable(sqlite, t)]));
  sqlite.close();

  if (!process.env.DIRECT_URL) process.loadEnvFile(".env");
  const prisma = new PrismaClient({ datasources: { db: { url: process.env.DIRECT_URL } } });
  try {
    await prisma.$transaction(
      async (tx) => {
        for (const table of TABLES) {
          if ((await delegate(tx, table).count()) > 0) {
            throw new Error(`Target table ${table} is not empty. Nothing was copied.`);
          }
        }
        for (const table of TABLES) {
          const rows = data.get(table)!;
          if (rows.length) await delegate(tx, table).createMany({ data: rows });
          if (table !== "Registration") {
            await tx.$executeRawUnsafe(
              `SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), COALESCE((SELECT MAX(id) FROM "${table}"), 0) + 1, false)`
            );
          }
          const copied = await delegate(tx, table).findMany({ orderBy: { id: "asc" } });
          if (normalize(copied, table) !== normalize(rows, table)) {
            throw new Error(`Verification failed for ${table}. Nothing was copied.`);
          }
          console.log(`${table}: ${rows.length} rows copied and verified`);
        }
      },
      { maxWait: 20000, timeout: 120000 }
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
