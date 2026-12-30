// Starts the local database (when DATABASE_URL is empty) and then Next.js.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 33077;

// Read the settings files too, so "setup" and "start" use the same database as the site.
// A value already set on the server wins, then .env.local, then .env.
for (const file of [".env.local", ".env"]) {
  if (existsSync(path.join(root, file))) process.loadEnvFile(path.join(root, file));
}

const listening = () => new Promise((resolve) => {
  const socket = net.connect(PORT, "127.0.0.1");
  socket.on("connect", () => { socket.destroy(); resolve(true); });
  socket.on("error", () => resolve(false));
});

/** Uses a MySQL or MariaDB already installed on this computer (XAMPP counts), with its own separate data folder. */
function installedServer() {
  if (process.platform !== "win32") return null;
  const inside = (base) => (existsSync(base) ? readdirSync(base).map((v) => path.join(base, v, "bin")) : []);
  const bins = ["C:\\xampp\\mysql\\bin", ...inside("C:\\Program Files\\MySQL"), ...readdirSync("C:\\Program Files").filter((n) => /^MariaDB/i.test(n)).map((n) => path.join("C:\\Program Files", n, "bin"))];
  return bins.find((b) => existsSync(path.join(b, "mysqld.exe"))) ?? null;
}

const LOCAL = { host: "127.0.0.1", port: PORT, user: "root" };

export async function startDatabase() {
  if (process.env.DATABASE_URL) return null;
  const url = `mysql://root@127.0.0.1:${PORT}/owaveor`;
  if (await listening()) { process.env.DATABASE_URL = url; return null; }
  const bin = installedServer();
  if (!bin) throw new Error("Set DATABASE_URL to a MySQL or MariaDB database, or install XAMPP to use a local one.");
  const data = path.join(root, ".data", "mysql");
  if (!existsSync(path.join(data, "mysql"))) {
    mkdirSync(data, { recursive: true });
    const maria = path.join(bin, "mysql_install_db.exe");
    const made = existsSync(maria) ? spawnSync(maria, [`--datadir=${data}`]) : spawnSync(path.join(bin, "mysqld.exe"), ["--no-defaults", "--initialize-insecure", `--datadir=${data}`]);
    if (made.status !== 0) throw new Error(`The local database could not be created.\n${made.stderr}`);
  }
  const child = spawn(path.join(bin, "mysqld.exe"), ["--no-defaults", `--datadir=${data}`, `--port=${PORT}`, "--bind-address=127.0.0.1"], { stdio: "ignore" });
  for (let i = 0; i < 120 && !(await listening()); i++) await new Promise((r) => setTimeout(r, 500));
  const { createConnection } = await import("mysql2/promise");
  const c = await createConnection(LOCAL);
  await c.query("CREATE DATABASE IF NOT EXISTS owaveor CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
  await c.end();
  process.env.DATABASE_URL = url;
  console.log(`Local database ready on port ${PORT} (data kept in .data/mysql)`);
  return {
    async stop() {
      const gone = new Promise((r) => child.on("exit", r));
      try { const end = await createConnection(LOCAL); await end.query("SHUTDOWN"); end.destroy(); } catch { child.kill(); }
      await Promise.race([gone, new Promise((r) => setTimeout(r, 10000))]);
    },
  };
}

const [command, ...args] = process.argv.slice(2);
if (command) {
  const server = await startDatabase();
  const script = command === "next" ? [path.join(root, "node_modules/next/dist/bin/next")] : ["--conditions=react-server", "--import", "tsx"];
  const child = spawn(process.execPath, [...script, ...args], { stdio: "inherit", cwd: root });
  const stop = async (code) => { await server?.stop(); process.exit(code ?? 0); };
  child.on("exit", stop);
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
}
