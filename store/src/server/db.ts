import "server-only";
import { createPool, type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";
import { env } from "@/lib/env";

const cache = globalThis as unknown as { _pool?: Pool; _ready?: Promise<void> };

const decode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

/** Reads mysql://user:password@host:port/name. Passwords may hold symbols that a strict URL would refuse. */
function connection(url: string) {
  const m = /^(?:mysql2?|mariadb):\/\/([^:@/]+)(?::(.*))?@([^@/:]+)(?::(\d+))?\/([^?/]+)/.exec(url.trim());
  if (!m) throw new Error(url ? "DATABASE_URL should look like mysql://user:password@host:3306/name." : "Set DATABASE_URL before running this site.");
  const [, user, password = "", host, port, database] = m;
  // "localhost" can turn into the IPv6 address ::1, which MySQL accounts often refuse.
  return { user: decode(user), password: decode(password), host: host === "localhost" ? "127.0.0.1" : host, port: Number(port || 3306), database: decode(database) };
}

/** One small pool for everything: shared hosting limits how many connections a site may open. */
export const pool = () => (cache._pool ??= createPool({
  ...connection(env.databaseUrl), connectionLimit: 5, connectTimeout: 8000, charset: "utf8mb4", timezone: "Z", stringifyObjects: true,
}));

/** Opens the database and makes any missing tables, once per server start. */
export function db() {
  return (cache._ready ??= setup().catch((error) => { cache._ready = undefined; throw error; }));
}

async function setup() {
  const { tables } = await import("./models");
  const { authOptions } = await import("./auth");
  const { getMigrations } = await import("better-auth/db/migration");
  const c = await pool().getConnection();
  try {
    // Two copies of the site starting together take turns.
    const [[lock]] = await c.query<RowDataPacket[]>("SELECT GET_LOCK(CONCAT('ow_', MD5(DATABASE())), 30) AS ok");
    if (!lock.ok) throw new Error("The database is busy being set up. Try again in a moment.");
    try {
      const [found] = await c.query<RowDataPacket[]>("SHOW TABLES LIKE 'store\\_%'");
      // Names and addresses in any language need utf8mb4. Some hosts do not allow this change; most use it already.
      if (!found.length) await c.query("ALTER DATABASE CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci").catch(() => {});
      for (const table of tables) { await c.query(table.ddl); await table.addMissingColumns(c); }
      await c.query("CREATE TABLE IF NOT EXISTS `store_files` (`name` VARCHAR(40) NOT NULL PRIMARY KEY, `bytes` MEDIUMBLOB NOT NULL, `createdAt` DATETIME(3) NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin");
      await (await getMigrations(authOptions())).runMigrations();
      // For owners who cannot reach the database themselves. Only an account that already exists is changed.
      if (env.ownerEmail) await c.query("UPDATE `user` SET role = 'owner' WHERE email = ?", [env.ownerEmail]);
    } finally {
      await c.query("SELECT RELEASE_LOCK(CONCAT('ow_', MD5(DATABASE())))");
    }
  } finally { c.release(); }
}

const RETRY = new Set(["ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT"]);

/** Runs the work as one unit: all of it is stored, or none. Work may run again if two requests collide. */
export async function transaction<R>(work: (c: PoolConnection) => Promise<R>): Promise<R> {
  for (let attempt = 1; ; attempt++) {
    const c = await pool().getConnection();
    try {
      await c.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
      await c.beginTransaction();
      const out = await work(c);
      await c.commit();
      return out;
    } catch (error) {
      await c.rollback().catch(() => {});
      if (attempt >= 5 || !RETRY.has((error as { code?: string }).code ?? "")) throw error;
    } finally { c.release(); }
    await new Promise((r) => setTimeout(r, 20 * attempt + Math.random() * 30));
  }
}

/** Uploaded pictures are kept in the database, because a hosting folder can be emptied when the site is updated. */
export const files = {
  async save(name: string, bytes: Buffer) {
    await db();
    await pool().execute("INSERT INTO `store_files` (`name`, `bytes`, `createdAt`) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE `name` = `name`", [name, bytes, new Date()]);
  },
  async read(name: string): Promise<Buffer | null> {
    await db();
    const [rows] = await pool().query<RowDataPacket[]>("SELECT `bytes` FROM `store_files` WHERE `name` = ?", [String(name)]);
    return rows[0]?.bytes ?? null;
  },
};

export interface AccountRow { id: string; email: string; name: string; role: string | null }

/** Sign-in accounts live in the sign-in system's own "user" table. */
export const accounts = {
  async list(kind: "staff" | "customers"): Promise<AccountRow[]> {
    await db();
    const where = kind === "staff" ? "role IN ('owner','editor')" : "role IS NULL OR role NOT IN ('owner','editor')";
    const [rows] = await pool().query<RowDataPacket[]>(`SELECT id, email, name, role FROM \`user\` WHERE ${where}`);
    return rows as AccountRow[];
  },
  async byEmail(email: string): Promise<AccountRow | null> {
    await db();
    const [rows] = await pool().query<RowDataPacket[]>("SELECT id, email, name, role FROM `user` WHERE email = ?", [String(email)]);
    return (rows[0] as AccountRow) ?? null;
  },
  async setRole(email: string, role: "owner" | "editor" | "customer") {
    await db();
    await pool().query<ResultSetHeader>("UPDATE `user` SET role = ? WHERE email = ?", [role, String(email)]);
  },
};
