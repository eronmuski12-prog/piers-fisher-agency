import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  inMemoryPersistence,
  initializeAuth,
  signOut,
  type Auth,
} from "firebase/auth";
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from "firebase/firestore";
import { getFunctions, type Functions } from "firebase/functions";
import { getStorage, type FirebaseStorage } from "firebase/storage";
import appletFirebaseConfig from "../../firebase-applet-config.json";

const firebaseConfig = {
  apiKey: (appletFirebaseConfig.apiKey || import.meta.env.VITE_FIREBASE_API_KEY || "").trim(),
  authDomain: (appletFirebaseConfig.authDomain || import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "").trim(),
  projectId: (appletFirebaseConfig.projectId || import.meta.env.VITE_FIREBASE_PROJECT_ID || "").trim(),
  storageBucket: (appletFirebaseConfig.storageBucket || import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "").trim(),
  messagingSenderId: (appletFirebaseConfig.messagingSenderId || import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "").trim(),
  appId: (appletFirebaseConfig.appId || import.meta.env.VITE_FIREBASE_APP_ID || "").trim(),
  firestoreDatabaseId: (appletFirebaseConfig.firestoreDatabaseId || "").trim(),
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId,
);

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let storageInstance: FirebaseStorage | null = null;
let functionsInstance: Functions | null = null;

if (isFirebaseConfigured) {
  appInstance = initializeApp(firebaseConfig);
  authInstance = getAuth(appInstance);
  /* CRITICAL: Always pass the provisioned Enterprise database ID explicitly.
     Let Firestore use streaming by default and auto-detect buffering proxies
     with an 8s long-polling timeout (below the 10s OnlineStateTracker cutoff). */
  const dbId = firebaseConfig.firestoreDatabaseId || undefined;
  if (typeof window !== "undefined") {
    try {
      dbInstance = initializeFirestore(
        appInstance,
        {
          experimentalAutoDetectLongPolling: true,
          experimentalLongPollingOptions: { timeoutSeconds: 8 },
          ignoreUndefinedProperties: true,
        },
        dbId,
      );
    } catch {
      dbInstance = dbId ? getFirestore(appInstance, dbId) : getFirestore(appInstance);
    }
  } else {
    dbInstance = dbId ? getFirestore(appInstance, dbId) : getFirestore(appInstance);
  }
  try {
    storageInstance = getStorage(appInstance);
  } catch {
    storageInstance = null;
  }
  try {
    functionsInstance = getFunctions(appInstance);
  } catch {
    functionsInstance = null;
  }
}

export const firebaseApp = appInstance;
export const auth = authInstance;
export const db = dbInstance;
export const storage = storageInstance;
export const functions = functionsInstance;

/**
 * Provisions a new Firebase Email/Password account using a temporary,
 * in-memory secondary Firebase App so the currently signed-in owner/admin
 * session is never disturbed. If onCreated throws, the newly created Auth
 * user is deleted before cleaning up the secondary app instance.
 */
export async function withSecondaryAuthUser<T>(
  email: string,
  password: string,
  onCreated: (uid: string) => Promise<T>,
): Promise<T> {
  if (!isFirebaseConfigured) {
    throw new Error("Service is temporarily unavailable. Please try again shortly.");
  }
  const appName = `affiliate-provision-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const secondaryApp = initializeApp(firebaseConfig, appName);
  let secondaryAuth: Auth;
  try {
    secondaryAuth = initializeAuth(secondaryApp, { persistence: inMemoryPersistence });
  } catch {
    secondaryAuth = getAuth(secondaryApp);
  }
  let createdUser: import("firebase/auth").User | null = null;
  let onCreatedSucceeded = false;
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    createdUser = cred.user;
    const result = await onCreated(cred.user.uid);
    onCreatedSucceeded = true;
    return result;
  } catch (err) {
    if (createdUser && !onCreatedSucceeded) {
      await deleteUser(createdUser).catch(() => undefined);
    }
    throw err;
  } finally {
    await signOut(secondaryAuth).catch(() => undefined);
    await deleteApp(secondaryApp).catch(() => undefined);
  }
}

export const DEFAULT_SITE_CONTENT_DOC_ID = "main";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const user = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid ?? null,
      email: user?.email ?? null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo:
        user?.providerData?.map((provider) => ({
          providerId: provider.providerId ?? null,
          email: provider.email ?? null,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(retried = false): Promise<void> {
  if (!dbInstance || typeof window === "undefined") {
    return;
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(dbInstance, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      if (!retried) {
        window.setTimeout(() => {
          void testConnection(true);
        }, 2500);
        return;
      }
      console.error("Please check your Firebase configuration.");
    }
  }
}

void testConnection();

export function getReadableFirebaseError(error: unknown): string {
  const errObj = error as { code?: string; message?: string } | null;
  const rawMessage = errObj?.message ?? "";
  let parsedMessage = rawMessage;
  let code = errObj?.code ?? "";

  if (rawMessage.startsWith("{")) {
    try {
      const info = JSON.parse(rawMessage) as Partial<FirestoreErrorInfo>;
      if (info.error) {
        parsedMessage = info.error;
        if (/Missing or insufficient permissions/i.test(info.error)) {
          code = "permission-denied";
        } else if (/Quota exceeded|RESOURCE_EXHAUSTED/i.test(info.error)) {
          code = "resource-exhausted";
        }
      }
    } catch {
      // Keep original message
    }
  }

  if (!isFirebaseConfigured) {
    return "Service is temporarily unavailable. Please try again shortly.";
  }

  switch (code) {
    case "permission-denied":
    case "functions/permission-denied":
      return "Access denied. You do not have permission to complete this action.";
    case "functions/unauthenticated":
      return "Please sign in again to continue.";
    case "functions/not-found":
      return "Team management service is not deployed yet. Deploy Cloud Functions from /functions on a Firebase Blaze plan.";
    case "functions/already-exists":
      return "An account with this email address already exists.";
    case "functions/failed-precondition":
    case "functions/invalid-argument":
      return parsedMessage || "Please check your entries and try again.";
    case "unavailable":
    case "network-request-failed":
    case "auth/network-request-failed":
      return "Unable to reach the server right now. Check your internet connection and try again.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-in is not enabled in Firebase Authentication yet.";
    case "auth/email-already-in-use":
      return "An account with this email address already exists. Use a different email or manage the existing account in Firebase Authentication.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password";
    case "auth/user-disabled":
      return "Access denied";
    case "auth/too-many-requests":
      return "Too many attempts, try again later";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/requires-recent-login":
      return "For security, please sign out and sign back in before changing your password.";
    case "auth/weak-password":
      return "Choose a stronger password (at least 10 characters).";
    case "storage/unauthorized":
      return "Upload was blocked by storage rules. Check that your file matches the allowed type and size (5 MB max), and that your account has Storage upload permissions.";
    case "storage/canceled":
      return "Upload was canceled.";
    case "storage/quota-exceeded":
      return "Storage quota exceeded. Please try again later.";
    case "resource-exhausted":
      return "Service quota reached temporarily. Please try again later.";
    default:
      if (/offline/i.test(parsedMessage)) {
        return "You appear to be offline. Please reconnect and try again.";
      }
      if (/internal/i.test(code) && /functions/.test(code)) {
        return "Team management service encountered an error. Verify Cloud Functions are deployed and configured.";
      }
      return parsedMessage || "Something went wrong. Please try again.";
  }
}
