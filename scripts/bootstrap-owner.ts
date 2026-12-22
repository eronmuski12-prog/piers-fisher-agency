/**
 * One-time bootstrap script to register the first owner account in Firestore /admins/{uid}
 * and apply custom claims { role: "owner", active: true } for Firebase Storage rules.
 *
 * Prerequisites:
 * 1. Enable Email/Password authentication in Firebase Console (and disable Google provider).
 * 2. Create the owner user in Firebase Authentication > Users and copy their UID.
 * 3. Authenticate with Application Default Credentials:
 *      gcloud auth application-default login
 * 4. Run from /functions (which has firebase-admin installed):
 *      OWNER_UID="<uid>" OWNER_EMAIL="<email>" OWNER_NAME="<name>" node ../scripts/bootstrap-owner.mjs
 *    Or with tsx / compiled firebase-admin in scope:
 *      OWNER_UID="<uid>" OWNER_EMAIL="<email>" OWNER_NAME="<name>" npx tsx scripts/bootstrap-owner.ts
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { initializeApp, getApps } = require("../functions/node_modules/firebase-admin/app") as typeof import("../functions/node_modules/firebase-admin/app");
const { getAuth } = require("../functions/node_modules/firebase-admin/auth") as typeof import("../functions/node_modules/firebase-admin/auth");
const { FieldValue, getFirestore } = require("../functions/node_modules/firebase-admin/firestore") as typeof import("../functions/node_modules/firebase-admin/firestore");

const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID ||
  "ai-studio-piersfisheragenc-b99fa4e6-eab9-447a-97d7-6c99fe3ee532";

async function main(): Promise<void> {
  const uid = (process.env.OWNER_UID ?? "").trim();
  const email = (process.env.OWNER_EMAIL ?? "").trim().toLowerCase();
  const name = (process.env.OWNER_NAME ?? "").trim();

  if (!uid || !email || !name) {
    console.error("Usage: OWNER_UID=<uid> OWNER_EMAIL=<email> OWNER_NAME=\"<Full Name>\" npx tsx scripts/bootstrap-owner.ts");
    process.exit(1);
  }

  const app = getApps().length > 0 ? getApps()[0]! : initializeApp();
  const auth = getAuth(app);
  const db = getFirestore(app, FIRESTORE_DATABASE_ID);

  await auth.getUser(uid);
  await auth.setCustomUserClaims(uid, { role: "owner", active: true });
  await db.collection("admins").doc(uid).set(
    {
      name,
      email,
      role: "owner",
      active: true,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: "bootstrap",
      lastLoginAt: null,
    },
    { merge: true },
  );

  console.log(`Bootstrapped owner ${name} (${email}) with UID ${uid} and custom claims.`);
}

main().catch((err) => {
  console.error("Failed to bootstrap owner:", err);
  process.exit(1);
});
