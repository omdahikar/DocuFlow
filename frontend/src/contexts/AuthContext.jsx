import { createContext, useContext, useEffect, useState } from "react";
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  deleteUser,
  onAuthStateChanged,
  updateProfile,
} from "firebase/auth";
import {
  doc, setDoc, getDoc, deleteDoc,
  collection, query, where, getDocs,
  serverTimestamp
} from "firebase/firestore";
import { auth, db, googleProvider, githubProvider } from "../firebase";
import { deleteFileLocally } from "../utils/fileStorage";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (firebaseUser) {
          try {
            const userRef = doc(db, "users", firebaseUser.uid);
            const snap = await getDoc(userRef);
            if (!snap.exists()) {
              await setDoc(userRef, {
                uid: firebaseUser.uid,
                email: firebaseUser.email,
                displayName: firebaseUser.displayName,
                photoURL: firebaseUser.photoURL,
                createdAt: serverTimestamp(),
                plan: "free",
              });
            }
          } catch (syncErr) {
            console.warn("Firestore user sync warning:", syncErr.message);
          }
          setUser(firebaseUser);
        } else {
          setUser(null);
        }
      } finally {
        setLoading(false);
      }
    });
    return unsub;
  }, []);

  const loginWithGoogle = () => signInWithPopup(auth, googleProvider);
  const loginWithGithub = () => signInWithPopup(auth, githubProvider);

  const loginWithEmail = (email, password) =>
    signInWithEmailAndPassword(auth, email, password);

  const registerWithEmail = async (email, password, displayName) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });
    return cred;
  };

  const logout = () => signOut(auth);

  const deleteAccount = async () => {
    if (!auth.currentUser) throw new Error("No user signed in");
    const uid = auth.currentUser.uid;

    // 1. Delete all user documents from Firestore and IndexedDB
    try {
      const q = query(collection(db, "documents"), where("uid", "==", uid));
      const snap = await getDocs(q);
      const deletePromises = snap.docs.map(async (docSnap) => {
        const data = docSnap.data();
        if (data.localId) {
          try { await deleteFileLocally(data.localId); } catch (err) { console.warn(err); }
        }
        return deleteDoc(doc(db, "documents", docSnap.id));
      });
      await Promise.all(deletePromises);
    } catch (err) {
      console.warn("Error deleting user documents:", err);
    }

    // 2. Delete user profile doc from Firestore
    try {
      await deleteDoc(doc(db, "users", uid));
    } catch (err) {
      console.warn("Error deleting user profile:", err);
    }

    // 3. Delete user in Firebase Authentication
    await deleteUser(auth.currentUser);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        loginWithGoogle,
        loginWithGithub,
        loginWithEmail,
        registerWithEmail,
        logout,
        deleteAccount
      }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
