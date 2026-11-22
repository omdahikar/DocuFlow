import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, GithubAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// ─── Real Firebase Config (project: first-project-1f568) ───────────────────
const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY            || "AIzaSyBjN3U1hDpOyJ70yk2GK1EgNbQG7fZEEzU",
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN        || "first-project-1f568.firebaseapp.com",
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID         || "first-project-1f568",
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET     || "first-project-1f568.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID|| "1054866722642",
  appId:             import.meta.env.VITE_FIREBASE_APP_ID             || "1:1054866722642:web:81d0736d398e94c4abb48b",
  measurementId:     import.meta.env.VITE_FIREBASE_MEASUREMENT_ID     || "G-Q8TRQLVCKC",
};

// ─── Init ───────────────────────────────────────────────────────────────────
const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);

// ─── Auth Providers ──────────────────────────────────────────────────────────
const googleProvider = new GoogleAuthProvider();
googleProvider.addScope("email");
googleProvider.addScope("profile");

const githubProvider = new GithubAuthProvider();

// ─── Storage (requires Blaze plan — gracefully disabled until upgraded) ──────
// When you upgrade to Blaze, uncomment:
// import { getStorage } from "firebase/storage";
// export const storage = getStorage(app);
export const storage = null;

export { auth, db, googleProvider, githubProvider };
export default app;
