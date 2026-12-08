import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

export const FIRESTORE_DATABASE_ID = "ai-studio-975ac03f-f54b-46aa-a616-92eb280a3d11";

/**
 * Firebase Web SDK configuration for MarketMate AI (`gen-lang-client-0057040830`).
 */
export const firebaseConfig = {
  apiKey: "AIzaSyAKghmb3nkeLx_P9AsgJiqj8IYw4Lt3mPk",
  authDomain: "gen-lang-client-0057040830.firebaseapp.com",
  projectId: "gen-lang-client-0057040830",
  storageBucket: "gen-lang-client-0057040830.firebasestorage.app",
  messagingSenderId: "614960035837",
  appId: "1:614960035837:web:604fa39d2f4ed73aa50b94",
} as const;

export const firebaseApp: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const firebaseAuth: Auth = getAuth(firebaseApp);

export const firebaseDb: Firestore = getFirestore(firebaseApp, FIRESTORE_DATABASE_ID);
