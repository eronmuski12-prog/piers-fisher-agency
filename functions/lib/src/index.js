"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminRemoveAffiliate = exports.adminUpdateAffiliateTier = exports.adminUpdateAffiliateStatus = exports.adminCreateAffiliate = exports.adminRemoveTeamMember = exports.adminSetTeamMemberActive = exports.adminSetTeamMemberRole = exports.adminCreateTeamMember = void 0;
const app_1 = require("firebase-admin/app");
const auth_1 = require("firebase-admin/auth");
const firestore_1 = require("firebase-admin/firestore");
const https_1 = require("firebase-functions/v2/https");
const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID ||
    "ai-studio-piersfisheragenc-b99fa4e6-eab9-447a-97d7-6c99fe3ee532";
const app = (0, app_1.getApps)().length > 0 ? (0, app_1.getApps)()[0] : (0, app_1.initializeApp)();
const db = (0, firestore_1.getFirestore)(app, FIRESTORE_DATABASE_ID);
const adminAuth = (0, auth_1.getAuth)(app);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function isValidRole(value) {
    return value === "owner" || value === "member";
}
function asTrimmedString(value, maxLen) {
    if (typeof value !== "string")
        return "";
    return value.trim().slice(0, maxLen);
}
async function requireActiveOwner(request) {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required.");
    }
    const callerUid = request.auth.uid;
    const snap = await db.collection("admins").doc(callerUid).get();
    if (!snap.exists) {
        throw new https_1.HttpsError("permission-denied", "Access denied.");
    }
    const data = snap.data();
    if (!data || data.active !== true || data.role !== "owner") {
        throw new https_1.HttpsError("permission-denied", "Only an active owner may manage team members.");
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
async function writeAudit(params) {
    await db.collection("auditLog").add({
        actorUid: params.actorUid,
        actorName: params.actorName.slice(0, 160),
        actorEmail: params.actorEmail,
        action: params.action.slice(0, 120),
        entityType: params.entityType ?? "team",
        entityId: params.entityId.slice(0, 128),
        entityLabel: params.entityLabel.slice(0, 240),
        ...(params.details ? { details: params.details.slice(0, 600) } : {}),
        createdAt: firestore_1.FieldValue.serverTimestamp(),
    });
}
function validatePassword(password) {
    return password.length >= 10 && password.length <= 128;
}
exports.adminCreateTeamMember = (0, https_1.onCall)(async (request) => {
    const caller = await requireActiveOwner(request);
    const payload = (request.data ?? {});
    const name = asTrimmedString(payload.name, 160);
    const email = asTrimmedString(payload.email, 200).toLowerCase();
    const role = payload.role;
    const tempPassword = typeof payload.temporaryPassword === "string" ? payload.temporaryPassword : "";
    if (name.length < 2) {
        throw new https_1.HttpsError("invalid-argument", "Name must be at least 2 characters.");
    }
    if (!EMAIL_RE.test(email)) {
        throw new https_1.HttpsError("invalid-argument", "A valid email address is required.");
    }
    if (!isValidRole(role)) {
        throw new https_1.HttpsError("invalid-argument", "Role must be owner or member.");
    }
    if (!validatePassword(tempPassword)) {
        throw new https_1.HttpsError("invalid-argument", "Temporary password must be between 10 and 128 characters.");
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
    }
    catch (err) {
        const code = err?.code ?? "";
        if (code === "auth/email-already-exists") {
            throw new https_1.HttpsError("already-exists", "An account with this email already exists.");
        }
        throw new https_1.HttpsError("internal", "Failed to create team member account.");
    }
    try {
        await adminAuth.setCustomUserClaims(createdUid, { role, active: true });
        await db.collection("admins").doc(createdUid).set({
            name,
            email,
            role,
            active: true,
            createdAt: firestore_1.FieldValue.serverTimestamp(),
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
    }
    catch (err) {
        // Roll back Auth user so we never leave orphaned auth accounts without an admins doc.
        await adminAuth.deleteUser(createdUid).catch(() => undefined);
        throw err instanceof https_1.HttpsError
            ? err
            : new https_1.HttpsError("internal", "Failed to save team member profile.");
    }
    return { uid: createdUid, name, email, role, active: true };
});
exports.adminSetTeamMemberRole = (0, https_1.onCall)(async (request) => {
    const caller = await requireActiveOwner(request);
    const payload = (request.data ?? {});
    const targetUid = asTrimmedString(payload.uid, 128);
    const role = payload.role;
    if (!targetUid) {
        throw new https_1.HttpsError("invalid-argument", "Target UID is required.");
    }
    if (!isValidRole(role)) {
        throw new https_1.HttpsError("invalid-argument", "Role must be owner or member.");
    }
    if (targetUid === caller.uid && role !== "owner") {
        throw new https_1.HttpsError("failed-precondition", "You cannot demote your own owner account.");
    }
    const ref = db.collection("admins").doc(targetUid);
    const snap = await ref.get();
    if (!snap.exists) {
        throw new https_1.HttpsError("not-found", "Team member not found.");
    }
    const existing = snap.data();
    if (existing.role === "owner" && role !== "owner" && existing.active) {
        const ownersSnap = await db.collection("admins").where("role", "==", "owner").where("active", "==", true).get();
        if (ownersSnap.size <= 1) {
            throw new https_1.HttpsError("failed-precondition", "At least one active owner must remain.");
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
exports.adminSetTeamMemberActive = (0, https_1.onCall)(async (request) => {
    const caller = await requireActiveOwner(request);
    const payload = (request.data ?? {});
    const targetUid = asTrimmedString(payload.uid, 128);
    const active = payload.active === true;
    if (!targetUid) {
        throw new https_1.HttpsError("invalid-argument", "Target UID is required.");
    }
    if (targetUid === caller.uid && !active) {
        throw new https_1.HttpsError("failed-precondition", "You cannot deactivate your own account.");
    }
    const ref = db.collection("admins").doc(targetUid);
    const snap = await ref.get();
    if (!snap.exists) {
        throw new https_1.HttpsError("not-found", "Team member not found.");
    }
    const existing = snap.data();
    if (!active && existing.role === "owner" && existing.active) {
        const ownersSnap = await db.collection("admins").where("role", "==", "owner").where("active", "==", true).get();
        if (ownersSnap.size <= 1) {
            throw new https_1.HttpsError("failed-precondition", "Cannot deactivate the last active owner.");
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
exports.adminRemoveTeamMember = (0, https_1.onCall)(async (request) => {
    const caller = await requireActiveOwner(request);
    const payload = (request.data ?? {});
    const targetUid = asTrimmedString(payload.uid, 128);
    if (!targetUid) {
        throw new https_1.HttpsError("invalid-argument", "Target UID is required.");
    }
    if (targetUid === caller.uid) {
        throw new https_1.HttpsError("failed-precondition", "You cannot remove your own account.");
    }
    const ref = db.collection("admins").doc(targetUid);
    const snap = await ref.get();
    if (!snap.exists) {
        throw new https_1.HttpsError("not-found", "Team member not found.");
    }
    const existing = snap.data();
    if (existing.role === "owner" && existing.active) {
        const ownersSnap = await db.collection("admins").where("role", "==", "owner").where("active", "==", true).get();
        if (ownersSnap.size <= 1) {
            throw new https_1.HttpsError("failed-precondition", "Cannot remove the last active owner.");
        }
    }
    await ref.delete();
    await adminAuth.deleteUser(targetUid).catch((err) => {
        const code = err?.code ?? "";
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
function isValidAffiliateTier(val) {
    return val === "Partner" || val === "Senior Partner" || val === "Preferred";
}
function isValidAffiliateStatus(val) {
    return val === "active" || val === "suspended" || val === "removed";
}
function asStringArray(val, maxItems = 25) {
    if (!Array.isArray(val))
        return [];
    return val
        .filter((item) => typeof item === "string")
        .map((s) => s.trim().slice(0, 120))
        .filter(Boolean)
        .slice(0, maxItems);
}
exports.adminCreateAffiliate = (0, https_1.onCall)(async (request) => {
    const caller = await requireActiveOwner(request);
    const payload = (request.data ?? {});
    const name = asTrimmedString(payload.name, 160);
    const email = asTrimmedString(payload.email, 200).toLowerCase();
    const company = asTrimmedString(payload.company, 200) || "Independent";
    const country = asTrimmedString(payload.country, 120);
    const region = asTrimmedString(payload.region, 160);
    const regions = asStringArray(payload.regions);
    const specialties = asStringArray(payload.specialties);
    const tier = payload.tier;
    const tempPassword = typeof payload.temporaryPassword === "string" ? payload.temporaryPassword : "";
    const applicationId = asTrimmedString(payload.applicationId, 128);
    if (name.length < 2) {
        throw new https_1.HttpsError("invalid-argument", "Name must be at least 2 characters.");
    }
    if (!EMAIL_RE.test(email)) {
        throw new https_1.HttpsError("invalid-argument", "A valid email address is required.");
    }
    if (!isValidAffiliateTier(tier)) {
        throw new https_1.HttpsError("invalid-argument", "Tier must be Partner, Senior Partner, or Preferred.");
    }
    if (!validatePassword(tempPassword)) {
        throw new https_1.HttpsError("invalid-argument", "Temporary password must be between 10 and 128 characters.");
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
    }
    catch (err) {
        const code = err?.code ?? "";
        if (code === "auth/email-already-exists") {
            throw new https_1.HttpsError("already-exists", "An account with this email already exists.");
        }
        throw new https_1.HttpsError("internal", "Failed to create affiliate account.");
    }
    try {
        await adminAuth.setCustomUserClaims(createdUid, {
            affiliate: true,
            affiliateActive: true,
        });
        await db.collection("affiliates").doc(createdUid).set({
            uid: createdUid,
            name,
            email,
            company,
            ...(country ? { country } : {}),
            ...(region ? { region } : {}),
            regions,
            specialties,
            tier,
            status: "active",
            mustChangePassword: true,
            notificationPrefs: {
                referralUpdates: true,
                commissionUpdates: true,
                announcements: true,
                messages: true,
            },
            ...(applicationId ? { applicationId } : {}),
            createdAt: firestore_1.FieldValue.serverTimestamp(),
            createdBy: caller.uid,
            lastLoginAt: null,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        });
        if (applicationId) {
            await db.collection("affiliateApplications").doc(applicationId).update({
                status: "approved",
                read: true,
                createdAffiliateUid: createdUid,
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            }).catch(() => undefined);
        }
        await writeAudit({
            actorUid: caller.uid,
            actorName: caller.doc.name,
            actorEmail: caller.doc.email,
            action: "Created affiliate account",
            entityType: "affiliate",
            entityId: createdUid,
            entityLabel: `${name} (${email})`,
            details: `Tier: ${tier}${applicationId ? ` · From app ${applicationId}` : ""}`,
        });
    }
    catch (err) {
        await adminAuth.deleteUser(createdUid).catch(() => undefined);
        throw err instanceof https_1.HttpsError
            ? err
            : new https_1.HttpsError("internal", "Failed to save affiliate profile.");
    }
    return { uid: createdUid, email, tier };
});
exports.adminUpdateAffiliateStatus = (0, https_1.onCall)(async (request) => {
    const caller = await requireActiveOwner(request);
    const payload = (request.data ?? {});
    const targetUid = asTrimmedString(payload.uid, 128);
    const status = payload.status;
    if (!targetUid) {
        throw new https_1.HttpsError("invalid-argument", "Target UID is required.");
    }
    if (!isValidAffiliateStatus(status)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid affiliate status.");
    }
    const ref = db.collection("affiliates").doc(targetUid);
    const snap = await ref.get();
    if (!snap.exists) {
        throw new https_1.HttpsError("not-found", "Affiliate account not found.");
    }
    const existing = snap.data();
    const isActive = status === "active";
    await adminAuth.updateUser(targetUid, { disabled: !isActive });
    await adminAuth.setCustomUserClaims(targetUid, {
        affiliate: true,
        affiliateActive: isActive,
    });
    if (!isActive) {
        await adminAuth.revokeRefreshTokens(targetUid);
    }
    await ref.update({
        status,
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    });
    await writeAudit({
        actorUid: caller.uid,
        actorName: caller.doc.name,
        actorEmail: caller.doc.email,
        action: `Set affiliate status: ${status}`,
        entityType: "affiliate",
        entityId: targetUid,
        entityLabel: `${existing.name ?? ""} (${existing.email ?? ""})`,
        details: `${existing.status ?? "unknown"} → ${status}`,
    });
    return { ok: true, uid: targetUid, status };
});
exports.adminUpdateAffiliateTier = (0, https_1.onCall)(async (request) => {
    const caller = await requireActiveOwner(request);
    const payload = (request.data ?? {});
    const targetUid = asTrimmedString(payload.uid, 128);
    const tier = payload.tier;
    if (!targetUid) {
        throw new https_1.HttpsError("invalid-argument", "Target UID is required.");
    }
    if (!isValidAffiliateTier(tier)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid affiliate tier.");
    }
    const ref = db.collection("affiliates").doc(targetUid);
    const snap = await ref.get();
    if (!snap.exists) {
        throw new https_1.HttpsError("not-found", "Affiliate account not found.");
    }
    const existing = snap.data();
    await ref.update({
        tier,
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    });
    await writeAudit({
        actorUid: caller.uid,
        actorName: caller.doc.name,
        actorEmail: caller.doc.email,
        action: "Changed affiliate tier",
        entityType: "affiliate",
        entityId: targetUid,
        entityLabel: `${existing.name ?? ""} (${existing.email ?? ""})`,
        details: `${existing.tier ?? "unknown"} → ${tier}`,
    });
    return { ok: true, uid: targetUid, tier };
});
exports.adminRemoveAffiliate = (0, https_1.onCall)(async (request) => {
    const caller = await requireActiveOwner(request);
    const payload = (request.data ?? {});
    const targetUid = asTrimmedString(payload.uid, 128);
    if (!targetUid) {
        throw new https_1.HttpsError("invalid-argument", "Target UID is required.");
    }
    const ref = db.collection("affiliates").doc(targetUid);
    const snap = await ref.get();
    if (!snap.exists) {
        throw new https_1.HttpsError("not-found", "Affiliate account not found.");
    }
    const existing = snap.data();
    await ref.delete();
    await adminAuth.deleteUser(targetUid).catch((err) => {
        const code = err?.code ?? "";
        if (code !== "auth/user-not-found") {
            throw err;
        }
    });
    await writeAudit({
        actorUid: caller.uid,
        actorName: caller.doc.name,
        actorEmail: caller.doc.email,
        action: "Removed affiliate account",
        entityType: "affiliate",
        entityId: targetUid,
        entityLabel: `${existing.name ?? ""} (${existing.email ?? ""})`,
    });
    return { ok: true, uid: targetUid, removed: true };
});
//# sourceMappingURL=index.js.map