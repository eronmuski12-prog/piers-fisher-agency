import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall, type CallableRequest } from "firebase-functions/v2/https";

const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID ||
  "ai-studio-piersfisheragenc-b99fa4e6-eab9-447a-97d7-6c99fe3ee532";

const app = getApps().length > 0 ? getApps()[0]! : initializeApp();
const db = getFirestore(app, FIRESTORE_DATABASE_ID);
const adminAuth = getAuth(app);

type AdminRole = "owner" | "member";

interface AdminDoc {
  name: string;
  email: string;
  role: AdminRole;
  active: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidRole(value: unknown): value is AdminRole {
  return value === "owner" || value === "member";
}

function asTrimmedString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

async function requireActiveOwner(request: CallableRequest<unknown>): Promise<{
  uid: string;
  doc: AdminDoc;
}> {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Authentication is required.");
  }
  const callerUid = request.auth.uid;
  const snap = await db.collection("admins").doc(callerUid).get();
  if (!snap.exists) {
    throw new HttpsError("permission-denied", "Access denied.");
  }
  const data = snap.data() as Partial<AdminDoc> | undefined;
  if (!data || data.active !== true || data.role !== "owner") {
    throw new HttpsError("permission-denied", "Only an active owner may manage team members.");
  }
  return {
    uid: callerUid,
    doc: {
      name: typeof data.name === "string" && data.name.trim() ? data.name.trim() : (request.auth.token.email ?? "Owner"),
      email: typeof data.email === "string" && data.email.trim() ? data.email.trim() : (request.auth.token.email ?? ""),
      role: "owner",
      active: true,
    },
  };
}

async function writeAudit(params: {
  actorUid: string;
  actorName: string;
  actorEmail: string;
  action: string;
  entityId: string;
  entityLabel: string;
  details?: string;
}): Promise<void> {
  await db.collection("auditLog").add({
    actorUid: params.actorUid,
    actorName: params.actorName.slice(0, 160),
    actorEmail: params.actorEmail,
    action: params.action.slice(0, 120),
    entityType: "team",
    entityId: params.entityId.slice(0, 128),
    entityLabel: params.entityLabel.slice(0, 240),
    ...(params.details ? { details: params.details.slice(0, 600) } : {}),
    createdAt: FieldValue.serverTimestamp(),
  });
}

function validatePassword(password: string): boolean {
  return password.length >= 10 && password.length <= 128;
}

export const adminCreateTeamMember = onCall(async (request) => {
  const caller = await requireActiveOwner(request);
  const payload = (request.data ?? {}) as Record<string, unknown>;

  const name = asTrimmedString(payload.name, 160);
  const email = asTrimmedString(payload.email, 200).toLowerCase();
  const role = payload.role;
  const tempPassword = typeof payload.temporaryPassword === "string" ? payload.temporaryPassword : "";

  if (name.length < 2) {
    throw new HttpsError("invalid-argument", "Name must be at least 2 characters.");
  }
  if (!EMAIL_RE.test(email)) {
    throw new HttpsError("invalid-argument", "A valid email address is required.");
  }
  if (!isValidRole(role)) {
    throw new HttpsError("invalid-argument", "Role must be owner or member.");
  }
  if (!validatePassword(tempPassword)) {
    throw new HttpsError("invalid-argument", "Temporary password must be between 10 and 128 characters.");
  }

  let createdUid = "";
  try {
    const userRecord = await adminAuth.createUser({
      email,
      password: tempPassword,
      displayName: name,
      disabled: false,
      emailVerified: false,
    });
    createdUid = userRecord.uid;
  } catch (err) {
    const code = (err as { code?: string } | null)?.code ?? "";
    if (code === "auth/email-already-exists") {
      throw new HttpsError("already-exists", "An account with this email already exists.");
    }
    throw new HttpsError("internal", "Failed to create team member account.");
  }

  try {
    await adminAuth.setCustomUserClaims(createdUid, { role, active: true });
    await db.collection("admins").doc(createdUid).set({
      name,
      email,
      role,
      active: true,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: caller.uid,
      lastLoginAt: null,
    });
    await writeAudit({
      actorUid: caller.uid,
      actorName: caller.doc.name,
      actorEmail: caller.doc.email,
      action: "Added team member",
      entityId: createdUid,
      entityLabel: `${name} (${email})`,
      details: `Role: ${role}`,
    });
  } catch (err) {
    // Roll back Auth user so we never leave orphaned auth accounts without an admins doc.
    await adminAuth.deleteUser(createdUid).catch(() => undefined);
    throw err instanceof HttpsError
      ? err
      : new HttpsError("internal", "Failed to save team member profile.");
  }

  return { uid: createdUid, name, email, role, active: true };
});

export const adminSetTeamMemberRole = onCall(async (request) => {
  const caller = await requireActiveOwner(request);
  const payload = (request.data ?? {}) as Record<string, unknown>;
  const targetUid = asTrimmedString(payload.uid, 128);
  const role = payload.role;

  if (!targetUid) {
    throw new HttpsError("invalid-argument", "Target UID is required.");
  }
  if (!isValidRole(role)) {
    throw new HttpsError("invalid-argument", "Role must be owner or member.");
  }
  if (targetUid === caller.uid && role !== "owner") {
    throw new HttpsError("failed-precondition", "You cannot demote your own owner account.");
  }

  const ref = db.collection("admins").doc(targetUid);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "Team member not found.");
  }
  const existing = snap.data() as AdminDoc;
  if (existing.role === "owner" && role !== "owner" && existing.active) {
    const ownersSnap = await db.collection("admins").where("role", "==", "owner").where("active", "==", true).get();
    if (ownersSnap.size <= 1) {
      throw new HttpsError("failed-precondition", "At least one active owner must remain.");
    }
  }

  await adminAuth.setCustomUserClaims(targetUid, { role, active: existing.active === true });
  await adminAuth.revokeRefreshTokens(targetUid);
  await ref.update({ role });
  await writeAudit({
    actorUid: caller.uid,
    actorName: caller.doc.name,
    actorEmail: caller.doc.email,
    action: "Changed team member role",
    entityId: targetUid,
    entityLabel: `${existing.name} (${existing.email})`,
    details: `${existing.role} → ${role}`,
  });

  return { uid: targetUid, role };
});

export const adminSetTeamMemberActive = onCall(async (request) => {
  const caller = await requireActiveOwner(request);
  const payload = (request.data ?? {}) as Record<string, unknown>;
  const targetUid = asTrimmedString(payload.uid, 128);
  const active = payload.active === true;

  if (!targetUid) {
    throw new HttpsError("invalid-argument", "Target UID is required.");
  }
  if (targetUid === caller.uid && !active) {
    throw new HttpsError("failed-precondition", "You cannot deactivate your own account.");
  }

  const ref = db.collection("admins").doc(targetUid);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "Team member not found.");
  }
  const existing = snap.data() as AdminDoc;

  if (!active && existing.role === "owner" && existing.active) {
    const ownersSnap = await db.collection("admins").where("role", "==", "owner").where("active", "==", true).get();
    if (ownersSnap.size <= 1) {
      throw new HttpsError("failed-precondition", "Cannot deactivate the last active owner.");
    }
  }

  await adminAuth.updateUser(targetUid, { disabled: !active });
  await adminAuth.setCustomUserClaims(targetUid, { role: existing.role, active });
  if (!active) {
    await adminAuth.revokeRefreshTokens(targetUid);
  }
  await ref.update({ active });

  await writeAudit({
    actorUid: caller.uid,
    actorName: caller.doc.name,
    actorEmail: caller.doc.email,
    action: active ? "Reactivated team member" : "Deactivated team member",
    entityId: targetUid,
    entityLabel: `${existing.name} (${existing.email})`,
  });

  return { uid: targetUid, active };
});

export const adminRemoveTeamMember = onCall(async (request) => {
  const caller = await requireActiveOwner(request);
  const payload = (request.data ?? {}) as Record<string, unknown>;
  const targetUid = asTrimmedString(payload.uid, 128);

  if (!targetUid) {
    throw new HttpsError("invalid-argument", "Target UID is required.");
  }
  if (targetUid === caller.uid) {
    throw new HttpsError("failed-precondition", "You cannot remove your own account.");
  }

  const ref = db.collection("admins").doc(targetUid);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "Team member not found.");
  }
  const existing = snap.data() as AdminDoc;

  if (existing.role === "owner" && existing.active) {
    const ownersSnap = await db.collection("admins").where("role", "==", "owner").where("active", "==", true).get();
    if (ownersSnap.size <= 1) {
      throw new HttpsError("failed-precondition", "Cannot remove the last active owner.");
    }
  }

  await ref.delete();
  await adminAuth.deleteUser(targetUid).catch((err: unknown) => {
    const code = (err as { code?: string } | null)?.code ?? "";
    if (code !== "auth/user-not-found") {
      throw err;
    }
  });

  await writeAudit({
    actorUid: caller.uid,
    actorName: caller.doc.name,
    actorEmail: caller.doc.email,
    action: "Removed team member",
    entityId: targetUid,
    entityLabel: `${existing.name} (${existing.email})`,
  });

  return { uid: targetUid, removed: true };
});
