import { initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";
import appletFirebaseConfig from "../../firebase-applet-config.json";

export const BOOTSTRAPPED_ADMIN_EMAIL = "eronmuski12@gmail.com";

const firebaseConfig = {
  apiKey: (appletFirebaseConfig.apiKey || import.meta.env.VITE_FIREBASE_API_KEY || "").trim(),
  authDomain: (appletFirebaseConfig.authDomain || import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "").trim(),
  projectId: (appletFirebaseConfig.projectId || import.meta.env.VITE_FIREBASE_PROJECT_ID || "").trim(),
  storageBucket: (appletFirebaseConfig.storageBucket || import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "").trim(),
  messagingSenderId: (appletFirebaseConfig.messagingSenderId || import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "").trim(),
  appId: (appletFirebaseConfig.appId || import.meta.env.VITE_FIREBASE_APP_ID || "").trim(),
  firestoreDatabaseId: (appletFirebaseConfig.firestoreDatabaseId || "").trim(),
};

export const ADMIN_UID = (import.meta.env.VITE_FIREBASE_ADMIN_UID ?? "").trim();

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
}

export const firebaseApp = appInstance;
export const auth = authInstance;
export const db = dbInstance;
export const storage = storageInstance;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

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
    return "Firebase is not configured yet. Please complete setup or email us directly.";
  }

  switch (code) {
    case "permission-denied":
      return "You do not have permission to complete this action. Please sign in with the authorized admin account.";
    case "unavailable":
    case "network-request-failed":
      return "Unable to reach the server right now. Check your internet connection and try again.";
    case "auth/popup-closed-by-user":
      return "Sign-in window was closed before completing login.";
    case "auth/popup-blocked":
      return "Pop-up was blocked by your browser. Allow pop-ups for this site and try again.";
    case "auth/unauthorized-domain":
      return "This domain is not yet authorized for Google Sign-In in Firebase Authentication.";
    case "auth/operation-not-allowed":
      return "This sign-in method is not enabled in the Firebase Console yet. Use Google Sign-In or enable Email/Password in Firebase Authentication.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Invalid email or password.";
    case "auth/too-many-requests":
      return "Too many sign-in attempts. Please wait a few minutes and try again.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "storage/unauthorized":
      return "Resume upload was blocked by storage rules. Ensure the file is PDF, DOC, or DOCX and under 5 MB, or submit without a file and email your resume directly.";
    case "storage/canceled":
      return "Resume upload was canceled.";
    case "storage/quota-exceeded":
      return "Storage quota exceeded. Please submit without a file and email your resume directly.";
    case "resource-exhausted":
      return "Service quota reached temporarily. Please try again tomorrow or email us directly.";
    default:
      if (/offline/i.test(parsedMessage)) {
        return "You appear to be offline. Please reconnect and submit again.";
      }
      return parsedMessage || "Something went wrong. Please try again or email us directly.";
  }
}
