// Starts the local database (when MONGODB_URI is empty) and then Next.js.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 27027;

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

/** Uses a MongoDB already installed on this computer, so nothing large has to download. */
function installedMongod() {
  const base = "C:\\Program Files\\MongoDB\\Server";
  if (process.platform !== "win32" || !existsSync(base)) return null;
  const found = readdirSync(base).sort((a, b) => Number(b) - Number(a)).map((v) => path.join(base, v, "bin", "mongod.exe")).find(existsSync);
  return found ?? null;
}

export async function startDatabase() {
  if (process.env.MONGODB_URI || (await listening())) return null;
  const installed = installedMongod();
  if (installed) process.env.MONGOMS_SYSTEM_BINARY ||= installed;
  const { MongoMemoryServer } = await import("mongodb-memory-server");
  const dbPath = path.join(root, ".data", "db");
  mkdirSync(dbPath, { recursive: true });
  const server = await MongoMemoryServer.create({ instance: { port: PORT, ip: "127.0.0.1", dbPath, storageEngine: "wiredTiger", launchTimeout: 90000 } });
  console.log(`Local database ready on port ${PORT} (data kept in .data/db)`);
  return server;
}

const [command, ...args] = process.argv.slice(2);
if (command) {
  const server = await startDatabase();
  const script = command === "next" ? [path.join(root, "node_modules/next/dist/bin/next")] : ["--conditions=react-server", "--import", "tsx"];
  const child = spawn(process.execPath, [...script, ...args], { stdio: "inherit", cwd: root });
  const stop = async (code) => { await server?.stop({ doCleanup: false }); process.exit(code ?? 0); };
  child.on("exit", stop);
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
}
