import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile,
  onAuthStateChanged, signOut, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

export const configured = !String(firebaseConfig.apiKey).startsWith("PASTE");
let auth, db;
if (configured) { const app = initializeApp(firebaseConfig); auth = getAuth(app); db = getFirestore(app); }

const ERR = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/user-not-found": "Wrong email or password.",
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/email-already-in-use": "An account with that email already exists. Please log in.",
  "auth/weak-password": "Password must be at least 8 characters.",
  "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
  "auth/network-request-failed": "No connection. Check your internet and try again."
};
export const friendly = e => ERR[e && e.code] || "Something went wrong. Please try again.";

// Only allow redirects to pages on this site (blocks open-redirect tricks).
export function safeNext() {
  const n = new URLSearchParams(location.search).get("next") || "";
  return /^[A-Za-z0-9_-]+\.html(\?[A-Za-z0-9_=&.-]*)?$/.test(n) ? n : "index.html";
}

export async function signUp({ name, phone, role, email, password }) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName: name });
  try { await setDoc(doc(db, "users", cred.user.uid), { name, phone, role, email, joined: new Date().toISOString(), createdAt: serverTimestamp() }); }
  catch (e) { console.warn("Profile details not saved (check Firestore rules):", e); }
  return cred.user;
}
// Keeps every account's record complete (email + join date), including accounts made before these were saved.
async function completeProfile(u) {
  try {
    const key = "dispatch_profile_" + u.uid; if (localStorage.getItem(key)) return;
    const ref = doc(db, "users", u.uid), snap = await getDoc(ref), d = snap.exists() ? snap.data() : {}, patch = {};
    if (!d.email && u.email) patch.email = u.email;
    if (!d.name && u.displayName) patch.name = u.displayName;
    if (!d.joined) { const ct = u.metadata && u.metadata.creationTime, t = ct ? new Date(ct) : null; patch.joined = t && !isNaN(t) ? t.toISOString() : new Date().toISOString(); }
    if (Object.keys(patch).length) await setDoc(ref, patch, { merge: true });
    localStorage.setItem(key, "1");
  } catch (e) { /* try again on the next visit */ }
}
export const logIn = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const resetPassword = email => sendPasswordResetEmail(auth, email);
export const logOut = () => signOut(auth);
export const onUser = cb => configured ? onAuthStateChanged(auth, u => { if (u) completeProfile(u); cb(u); }) : cb(null);

export { auth, db };
