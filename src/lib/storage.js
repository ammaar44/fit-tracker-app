import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from "firebase/firestore";
import { db, getUser } from "./firebase";

// Drop-in replacements for the old window.storage.get/set calls used throughout App.jsx.
// Same signature (key, fallback) / (key, value) — every existing call site works unchanged.
// Data is stored per-user at: users/{uid}/data/{key}

function sanitizeKey(key) {
  // Firestore doc IDs can't contain "/". Everything else (colons, dashes) is fine,
  // and this app's keys (e.g. "meals:2026-07-27") never contain slashes.
  return key.replace(/\//g, "_");
}

export async function loadJSON(key, fallback) {
  try {
    const user = await getUser();
    const ref = doc(db, "users", user.uid, "data", sanitizeKey(key));
    const snap = await getDoc(ref);
    if (!snap.exists()) return fallback;
    const raw = snap.data().value;
    return raw !== undefined ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.error("loadJSON failed for key:", key, e);
    return fallback;
  }
}

export async function saveJSON(key, value) {
  try {
    const user = await getUser();
    const ref = doc(db, "users", user.uid, "data", sanitizeKey(key));
    await setDoc(ref, { value: JSON.stringify(value), updatedAt: Date.now() });
  } catch (e) {
    console.error("saveJSON failed for key:", key, e);
  }
}

export async function deleteKey(key) {
  try {
    const user = await getUser();
    const ref = doc(db, "users", user.uid, "data", sanitizeKey(key));
    await deleteDoc(ref);
  } catch (e) {
    console.error("deleteKey failed for key:", key, e);
  }
}

export async function listKeys(prefix = "") {
  try {
    const user = await getUser();
    const snap = await getDocs(collection(db, "users", user.uid, "data"));
    return snap.docs.map((d) => d.id).filter((k) => k.startsWith(prefix));
  } catch (e) {
    console.error("listKeys failed:", e);
    return [];
  }
}
