import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import { onAuthChange, signInWithGoogle, signOutUser } from "./lib/firebase";

function AuthGate() {
  const [user, setUser] = useState(undefined); // undefined = still checking, null = signed out
  const [error, setError] = useState("");

  useEffect(() => onAuthChange(setUser), []);

  if (user === undefined) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: "sans-serif", color: "#888" }}>
        Loading…
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: "sans-serif", gap: 16, padding: 24, textAlign: "center" }}>
        <h1 style={{ fontSize: 24, margin: 0 }}>Fit Tracker</h1>
        <p style={{ color: "#666", margin: 0, maxWidth: 320 }}>
          Sign in with Google to save your logs and access them from any device.
        </p>
        <button
          onClick={() => {
            setError("");
            signInWithGoogle().catch((e) => setError(e.message || "Sign-in failed. Please try again."));
          }}
          style={{
            padding: "12px 24px",
            fontSize: 16,
            borderRadius: 8,
            border: "1px solid #ccc",
            background: "#fff",
            cursor: "pointer",
          }}
        >
          Sign in with Google
        </button>
        {error && <p style={{ color: "#c0392b", fontSize: 14 }}>{error}</p>}
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8, padding: "8px 16px", fontFamily: "sans-serif", fontSize: 13, color: "#666" }}>
        <span>{user.displayName || user.email}</span>
        <button
          onClick={() => signOutUser()}
          style={{ border: "none", background: "none", color: "#3b82f6", cursor: "pointer", fontSize: 13, padding: 0 }}
        >
          Sign out
        </button>
      </div>
      <App />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthGate />
  </React.StrictMode>
);
