import { getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage, type Storage } from "firebase-admin/storage";
import { getEnv } from "./env";

/**
 * Singleton Firebase Admin SDK accessor.
 * Uses Application Default Credentials (never commits or loads service account key files).
 * Respects custom Firestore databaseId when configured and not "(default)".
 */
export function getFirebaseApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }

  const env = getEnv();
  return initializeApp({
    ...(env.firebaseProjectId ? { projectId: env.firebaseProjectId } : {}),
    ...(env.firebaseStorageBucket ? { storageBucket: env.firebaseStorageBucket } : {}),
  });
}

export function getFirebaseAuth(): Auth {
  return getAuth(getFirebaseApp());
}

export function getFirestoreDb(): Firestore {
  const app = getFirebaseApp();
  const { firebaseDatabaseId } = getEnv();
  if (firebaseDatabaseId && firebaseDatabaseId !== "(default)") {
    return getFirestore(app, firebaseDatabaseId);
  }
  return getFirestore(app);
}

export function getFirebaseStorage(): Storage {
  return getStorage(getFirebaseApp());
}
