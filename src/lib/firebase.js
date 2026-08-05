import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut as firebaseSignOut, onAuthStateChanged } from "firebase/auth";
import { getFirestore, enableIndexedDbPersistence, doc, setDoc, arrayUnion } from "firebase/firestore";
import { getMessaging, getToken, isSupported } from "firebase/messaging";

// These values come from your Firebase project settings (Project settings > General > Your apps).
// They are safe to expose in client-side code — Firestore security rules are what actually
// protect the data, not these values. See README.md for setup steps.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Cache reads locally so the app still works offline / on flaky connections,
// and syncs back to Firestore once the connection returns.
try {
  enableIndexedDbPersistence(db);
} catch (e) {
  // Fails silently in browsers/tabs that don't support it (e.g. multiple tabs open) — not critical.
}

// Real login: each person signs in with their own Google account, so their data
// (stored at users/{their-google-uid}/data/*) follows them to any device or browser
// where they sign in with that same account. `authReady` resolves once we know who
// (if anyone) is signed in — the app's storage functions await it before every
// read/write. `currentUser` / onAuthChange let the UI show a sign-in screen when
// nobody is signed in yet.
const googleProvider = new GoogleAuthProvider();

let readyResolve;
export const authReady = new Promise((resolve) => {
  readyResolve = resolve;
});
let resolved = false;

export let currentUser = null;
const listeners = new Set();
export function onAuthChange(cb) {
  listeners.add(cb);
  cb(currentUser);
  return () => listeners.delete(cb);
}

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  listeners.forEach((cb) => cb(user));
  if (user && !resolved) {
    resolved = true;
    readyResolve(user);
  }
});

export function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export function signOutUser() {
  return firebaseSignOut(auth);
}

// Always resolves to whoever is signed in *right now* (not just the first person
// to ever sign in) — so if someone signs out and a different Google account signs
// in during the same browser session, their data doesn't get mixed up.
export function getUser() {
  if (currentUser) return Promise.resolve(currentUser);
  return new Promise((resolve) => {
    const unsub = onAuthChange((user) => {
      if (user) {
        unsub();
        resolve(user);
      }
    });
  });
}

// Push notifications (meal/water/habit reminders sent by the scheduled Cloud Function
// in /functions, even when the app/browser is closed). Requires:
//   1. A service worker at /public/firebase-messaging-sw.js (already added)
//   2. A VITE_FIREBASE_VAPID_KEY env var — generate it in Firebase Console >
//      Project settings > Cloud Messaging > Web Push certificates.
// The resulting device token is stored at users/{uid}/data/push-tokens so the
// Cloud Function knows where to send each user's notifications.
export async function registerForPush() {
  const supported = await isSupported().catch(() => false);
  if (!supported) throw new Error("Push notifications aren't supported in this browser.");

  const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
  const messaging = getMessaging(app);
  const token = await getToken(messaging, {
    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration: registration,
  });
  if (!token) throw new Error("Could not get a push token — permission may have been denied.");

  const user = await getUser();
  const ref = doc(db, "users", user.uid, "data", "push-tokens");
  await setDoc(ref, { tokens: arrayUnion(token), updatedAt: Date.now() }, { merge: true });
  return token;
}
