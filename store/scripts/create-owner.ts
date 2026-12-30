/** Creates (or promotes) the owner account. There is no default password. */
import { createInterface } from "node:readline/promises";
import { auth } from "@/server/auth";
import { accounts } from "@/server/db";
import { ensureSeed } from "@/server/seed";

async function main() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const email = (process.env.OWNER_EMAIL || (await rl.question("Owner email: "))).trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD || (await rl.question("Choose a password (10 characters or more): "));
  rl.close();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("That is not an email address.");
  await ensureSeed();
  if (!(await accounts.byEmail(email))) {
    if (password.length < 10) throw new Error("Use at least 10 characters.");
    await auth().api.signUpEmail({ body: { email, password, name: "Owner" } });
  } else console.log("This account exists already. Its password stays as it was.");
  await accounts.setRole(email, "owner");
  console.log(`Done. ${email} can sign in at /admin.`);
  process.exit(0);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
