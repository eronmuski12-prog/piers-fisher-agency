/**
 * Local developer CLI to grant or revoke Piers Fisher Agency Partner Console access.
 * Run on your computer only — never bundled into the website.
 *
 * Prerequisites:
 *   1. Download a Firebase service account private key and save it OUTSIDE this project.
 *   2. Set GOOGLE_APPLICATION_CREDENTIALS to that file path:
 *        macOS/Linux: export GOOGLE_APPLICATION_CREDENTIALS="/path/outside/repo/key.json"
 *        PowerShell:  $env:GOOGLE_APPLICATION_CREDENTIALS="C:\path\outside\repo\key.json"
 *   3. Ensure firebase-admin is installed (in /functions via `npm --prefix functions install` or globally).
 *
 * Usage:
 *   npm run grant-admin -- email@example.com "Full Name" owner
 *   npm run grant-admin -- email@example.com "Full Name" member
 *   npm run revoke-admin -- email@example.com
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const require = createRequire(import.meta.url);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_ROLES = new Set(["owner", "member"]);

function loadFirebaseAdmin() {
  const candidates = [
    "firebase-admin",
    path.join(ROOT_DIR, "functions", "node_modules", "firebase-admin"),
  ];
  for (const base of candidates) {
    try {
      const appMod = require(`${base}/app`);
      const authMod = require(`${base}/auth`);
      const firestoreMod = require(`${base}/firestore`);
      return { appMod, authMod, firestoreMod };
    } catch {
      // Try next resolution path.
    }
  }
  console.error(
    "Error: Could not find firebase-admin. Run `npm --prefix functions install` and try again.",
  );
  process.exit(1);
}

function readServiceAccount() {
  const credPath = (process.env.GOOGLE_APPLICATION_CREDENTIALS ?? "").trim();
  if (!credPath) {
    console.error(
      "Error: Missing credentials. Set GOOGLE_APPLICATION_CREDENTIALS to the full path of your service account JSON key saved outside this repository.",
    );
    process.exit(1);
  }
  const resolved = path.resolve(credPath);
  if (!fs.existsSync(resolved)) {
    console.error(`Error: Credentials file not found at: ${resolved}`);
    process.exit(1);
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(resolved, "utf-8"));
  } catch (err) {
    console.error(`Error: Could not parse credentials JSON (${resolved}): ${err.message}`);
    process.exit(1);
  }
  if (!parsed || !parsed.project_id || !parsed.client_email || !parsed.private_key) {
    console.error(
      "Error: Credentials file is missing required service account fields (project_id, client_email, private_key).",
    );
    process.exit(1);
  }
  return parsed;
}

function resolveDatabaseId() {
  const envDbId = (process.env.FIRESTORE_DATABASE_ID ?? "").trim();
  if (envDbId) return envDbId;
  const cfgPath = path.join(ROOT_DIR, "firebase-applet-config.json");
  if (fs.existsSync(cfgPath)) {
    try {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf-8"));
      const dbId = String(cfg.firestoreDatabaseId ?? "").trim();
      if (dbId && dbId !== "(default)") {
        return dbId;
      }
    } catch {
      // Fall through to default database.
    }
  }
  return "";
}

function generateTempPassword(length = 16) {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*-_=+";
  const all = upper + lower + digits + symbols;
  const chars = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)],
  ];
  while (chars.length < length) {
    chars.push(all[crypto.randomInt(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function initAdmin() {
  const serviceAccount = readServiceAccount();
  const { appMod, authMod, firestoreMod } = loadFirebaseAdmin();
  const app =
    appMod.getApps().length > 0
      ? appMod.getApp()
      : appMod.initializeApp({
          credential: appMod.cert(serviceAccount),
          projectId: serviceAccount.project_id,
        });
  const auth = authMod.getAuth(app);
  const dbId = resolveDatabaseId();
  const db = dbId ? firestoreMod.getFirestore(app, dbId) : firestoreMod.getFirestore(app);
  return { auth, db, FieldValue: firestoreMod.FieldValue, projectId: serviceAccount.project_id, dbId };
}

async function grantAdmin(args) {
  const rawEmail = (args[0] ?? "").trim().toLowerCase();
  const rawName = (args[1] ?? "").trim();
  const rawRole = (args[2] ?? "").trim().toLowerCase();

  if (!rawEmail || !rawName || !rawRole) {
    console.error('Usage: npm run grant-admin -- email@example.com "Full Name" <owner|member>');
    process.exit(1);
  }
  if (!EMAIL_RE.test(rawEmail)) {
    console.error(`Error: Invalid email address: "${rawEmail}"`);
    process.exit(1);
  }
  if (!VALID_ROLES.has(rawRole)) {
    console.error(`Error: Invalid role "${rawRole}". Must be "owner" or "member".`);
    process.exit(1);
  }

  const { auth, db, FieldValue, projectId, dbId } = initAdmin();

  let userRecord;
  let generatedPassword = null;
  try {
    userRecord = await auth.getUserByEmail(rawEmail);
  } catch (err) {
    if (err && err.code === "auth/user-not-found") {
      generatedPassword = generateTempPassword(16);
      userRecord = await auth.createUser({
        email: rawEmail,
        password: generatedPassword,
        displayName: rawName,
        disabled: false,
      });
    } else {
      throw err;
    }
  }

  await auth.setCustomUserClaims(userRecord.uid, {
    ...(userRecord.customClaims ?? {}),
    role: rawRole,
    active: true,
  });

  const adminRef = db.collection("admins").doc(userRecord.uid);
  const existing = await adminRef.get();
  const payload = {
    name: rawName,
    email: rawEmail,
    role: rawRole,
    active: true,
    createdBy: "script",
    createdAt: existing.exists && existing.data()?.createdAt ? existing.data().createdAt : FieldValue.serverTimestamp(),
  };
  if (!existing.exists) {
    payload.lastLoginAt = null;
  }
  await adminRef.set(payload, { merge: true });

  console.log(
    `Success: Granted ${rawRole} access to ${rawName} (${rawEmail}) [UID: ${userRecord.uid}] on project ${projectId}${dbId ? ` (db: ${dbId})` : ""}.`,
  );
  if (generatedPassword) {
    console.log("");
    console.log("New Firebase Auth user created.");
    console.log(`Temporary password (shown once — share securely): ${generatedPassword}`);
    console.log("Ask the user to sign in and change their password under My account.");
  }
}

async function revokeAdmin(args) {
  const rawEmail = (args[0] ?? "").trim().toLowerCase();
  if (!rawEmail) {
    console.error("Usage: npm run revoke-admin -- email@example.com");
    process.exit(1);
  }
  if (!EMAIL_RE.test(rawEmail)) {
    console.error(`Error: Invalid email address: "${rawEmail}"`);
    process.exit(1);
  }

  const { auth, db, projectId, dbId } = initAdmin();

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(rawEmail);
  } catch (err) {
    if (err && err.code === "auth/user-not-found") {
      console.error(`Error: User not found in Firebase Auth for email: ${rawEmail}`);
      process.exit(1);
    }
    throw err;
  }

  const adminRef = db.collection("admins").doc(userRecord.uid);
  const existing = await adminRef.get();
  if (!existing.exists) {
    console.error(`Error: No admins/${userRecord.uid} document found for ${rawEmail}.`);
    process.exit(1);
  }

  await adminRef.update({ active: false });
  await auth.setCustomUserClaims(userRecord.uid, {
    ...(userRecord.customClaims ?? {}),
    active: false,
  });
  await auth.revokeRefreshTokens(userRecord.uid);

  console.log(
    `Success: Revoked admin access (active: false) for ${rawEmail} [UID: ${userRecord.uid}] on project ${projectId}${dbId ? ` (db: ${dbId})` : ""}.`,
  );
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv[0] === "--revoke") {
    await revokeAdmin(argv.slice(1));
  } else {
    await grantAdmin(argv);
  }
}

main().catch((err) => {
  console.error("Error:", err && err.message ? err.message : err);
  process.exit(1);
});
