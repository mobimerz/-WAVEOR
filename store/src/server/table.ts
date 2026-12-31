import "server-only";
import { randomBytes } from "node:crypto";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { pool, transaction } from "./db";

/*
 * Each table has real columns for the fields that are searched or sorted, and one JSON text column ("data")
 * for the rest. LONGTEXT is used because MySQL and MariaDB handle the JSON type differently.
 */
type Kind = "id" | "text" | "int" | "bool" | "date";
const SQL: Record<Kind, string> = { id: "VARCHAR(190)", text: "TEXT", int: "BIGINT", bool: "TINYINT(1)", date: "DATETIME(3)" };

type Scalar = string | number | boolean | Date | null;
type Test = Scalar | { in: Scalar[] } | { not: Scalar } | { gte: Scalar } | { lte: Scalar } | { contains: string };
export type Where<T> = { [K in keyof T]?: Test };
export interface Base { id: string; createdAt: Date; updatedAt: Date }
type Fields<T> = Omit<T, keyof Base>;
interface Options<T> { sort?: [keyof T & string, "ASC" | "DESC"][]; limit?: number }

const q = (name: string) => `\`${name}\``;
/** 24 letters and digits, the shape every link and form in the store expects. */
export const newId = () => randomBytes(12).toString("hex");
export const isId = (id: string) => /^[a-f0-9]{24}$/.test(id);

export class Table<T extends Base, C extends keyof T & string> {
  private cols: Record<string, Kind>;
  readonly ddl: string;

  constructor(private name: string, columns: Record<C, Kind>, private defaults: () => Partial<Fields<T>>, keys: { unique?: C[]; index?: C[] } = {}) {
    this.cols = { ...columns, createdAt: "date", updatedAt: "date" };
    this.ddl = `CREATE TABLE IF NOT EXISTS ${q(name)} (${[
      "`id` CHAR(24) NOT NULL PRIMARY KEY",
      ...Object.entries(this.cols).map(([c, kind]) => `${q(c)} ${SQL[kind]} NULL`),
      "`data` LONGTEXT NOT NULL",
      ...(keys.unique ?? []).map((c) => `UNIQUE KEY ${q(`${c}_unique`)} (${q(c)})`),
      ...(keys.index ?? []).map((c) => `KEY ${q(`${c}_index`)} (${q(c)})`),
    ].join(", ")}) ENGINE=InnoDB ROW_FORMAT=DYNAMIC DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`;
  }

  /** Adds columns that newer versions of the site need. Never removes or changes one. */
  async addMissingColumns(c: PoolConnection) {
    const [found] = await c.query<RowDataPacket[]>(`SHOW COLUMNS FROM ${q(this.name)}`);
    const have = new Set(found.map((f) => f.Field));
    for (const [name, kind] of Object.entries(this.cols)) if (!have.has(name)) await c.query(`ALTER TABLE ${q(this.name)} ADD COLUMN ${q(name)} ${SQL[kind]} NULL`);
  }

  /** A list of conditions means "any of these". */
  private where(filter: Where<T> | Where<T>[]) {
    const args: Scalar[] = [];
    const add = (v: unknown) => {
      if (v === undefined || (typeof v === "object" && v !== null && !(v instanceof Date))) throw new Error("A search value must be plain.");
      args.push(v as Scalar);
      return "?";
    };
    const one = (part: Where<T>) => Object.entries(part).map(([field, test]) => {
      if (field !== "id" && !(field in this.cols)) throw new Error(`${this.name} cannot be searched by ${field}.`);
      const c = q(field), t = test as Test;
      if (t === null) return `${c} IS NULL`;
      if (typeof t !== "object" || t instanceof Date) return `${c} = ${add(t)}`;
      if ("in" in t) return t.in.length ? `${c} IN (${t.in.map(add).join(",")})` : "FALSE";
      if ("not" in t) return t.not === null ? `${c} IS NOT NULL` : `(${c} IS NULL OR ${c} <> ${add(t.not)})`;
      if ("gte" in t) return `${c} >= ${add(t.gte)}`;
      if ("lte" in t) return `${c} <= ${add(t.lte)}`;
      if ("contains" in t) return `${c} COLLATE utf8mb4_general_ci LIKE ${add(`%${t.contains.replace(/[\\%_]/g, "\\$&")}%`)}`;
      throw new Error("A search value must be plain.");
    }).join(" AND ") || "TRUE";
    const sql = (Array.isArray(filter) ? filter : [filter]).map((p) => `(${one(p)})`).join(" OR ") || "FALSE";
    return { sql, args };
  }

  private read(row: RowDataPacket): T {
    const { data, ...cols } = row;
    for (const [c, kind] of Object.entries(this.cols)) if (kind === "bool" && cols[c] != null) cols[c] = !!cols[c];
    const doc = { ...(data ? JSON.parse(data) : {}), ...cols };
    // Entries saved before a field existed get its starting value.
    for (const [k, v] of Object.entries(this.defaults())) if (doc[k] == null && (data || k in this.cols)) doc[k] = v;
    return doc as T;
  }

  private write(doc: T) {
    const row: Record<string, unknown> = {}, data: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(doc)) (k === "id" || k in this.cols ? row : data)[k] = v ?? null;
    return { ...row, data: JSON.stringify(data) } as Record<string, Scalar>;
  }

  private async select(columns: string, filter: Where<T> | Where<T>[], { sort = [], limit }: Options<T>) {
    const { sql, args } = this.where(filter);
    for (const [c] of sort) if (!(c in this.cols)) throw new Error(`${this.name} cannot be sorted by ${c}.`);
    const order = sort.length ? ` ORDER BY ${sort.map(([c, d]) => `${q(c)} ${d === "DESC" ? "DESC" : "ASC"}`).join(", ")}` : "";
    const [rows] = await pool().query<RowDataPacket[]>(`SELECT ${columns} FROM ${q(this.name)} WHERE ${sql}${order}${limit ? ` LIMIT ${Math.trunc(limit)}` : ""}`, args);
    return rows.map((r) => this.read(r));
  }

  find(filter: Where<T> | Where<T>[] = {}, options: Options<T> = {}): Promise<T[]> { return this.select("*", filter, options); }

  /** Only the searchable columns, for long lists. */
  findLight(filter: Where<T> | Where<T>[] = {}, options: Options<T> = {}): Promise<Pick<T, C | keyof Base>[]> {
    return this.select(["id", ...Object.keys(this.cols)].map(q).join(","), filter, options);
  }

  async findOne(filter: Where<T>): Promise<T | null> { return (await this.find(filter, { limit: 1 }))[0] ?? null; }

  async count(filter: Where<T> | Where<T>[] = {}) {
    const { sql, args } = this.where(filter);
    const [rows] = await pool().query<RowDataPacket[]>(`SELECT COUNT(*) AS n FROM ${q(this.name)} WHERE ${sql}`, args);
    return Number(rows[0].n);
  }

  async create(values: Partial<Fields<T>>): Promise<T> {
    const now = new Date();
    const doc = { ...this.defaults(), ...values, id: newId(), createdAt: now, updatedAt: now } as T;
    const row = this.write(doc);
    const names = Object.keys(row);
    await pool().query(`INSERT INTO ${q(this.name)} (${names.map(q).join(",")}) VALUES (${names.map(() => "?").join(",")})`, Object.values(row));
    return doc;
  }

  /** Adds it unless its unique key is already taken. Returns null when it was. */
  async createIfNew(values: Partial<Fields<T>>): Promise<T | null> {
    try { return await this.create(values); } catch (error) {
      if ((error as { code?: string }).code === "ER_DUP_ENTRY") return null;
      throw error;
    }
  }

  /**
   * Changes the one matching entry and returns it, or returns null when nothing matches or the change is refused.
   * The entry is locked while it is read and changed, so two requests can never both win.
   */
  update(filter: Where<T>, change: Partial<Fields<T>> | ((doc: T) => Partial<Fields<T>> | null)): Promise<T | null> {
    const { sql, args } = this.where(filter);
    return transaction(async (c: PoolConnection) => {
      const [rows] = await c.query<RowDataPacket[]>(`SELECT * FROM ${q(this.name)} WHERE ${sql} LIMIT 1 FOR UPDATE`, args);
      if (!rows[0]) return null;
      const doc = this.read(rows[0]);
      const patch = typeof change === "function" ? change(doc) : change;
      if (!patch) return null;
      // Always moves forward, so a form opened earlier can tell that something changed.
      const next = { ...doc, ...patch, id: doc.id, createdAt: doc.createdAt, updatedAt: new Date(Math.max(Date.now(), doc.updatedAt.getTime() + 1)) } as T;
      const row = this.write(next);
      const names = Object.keys(row).filter((n) => n !== "id");
      await c.query(`UPDATE ${q(this.name)} SET ${names.map((n) => `${q(n)} = ?`).join(", ")} WHERE \`id\` = ?`, [...names.map((n) => row[n]), doc.id]);
      return next;
    });
  }

  async remove(id: string) { await pool().query(`DELETE FROM ${q(this.name)} WHERE \`id\` = ?`, [String(id)]); }
}
