// This file must be served from the site root (public/firebase-messaging-sw.js -> /firebase-messaging-sw.js)
// so the browser can register it as a service worker. It receives push notifications sent by the
// scheduled Cloud Function (functions/index.js) even when this tab/app is closed.

importScripts("https://www.gstatic.com/firebasejs/10.13.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.13.0/firebase-messaging-compat.js");

// Service workers can't read Vite's import.meta.env, so these values are duplicated here.
// They are safe to expose publicly (same as firebase.js) — fill them in with the SAME values
// from your .env file.
firebase.initializeApp({
  apiKey: "AIzaSyAVFppZTZQyOxCzvrVJs4WCMa9EK_jD7IM",
  authDomain: "fit-traker-58887.firebaseapp.com",
  projectId: "fit-traker-58887",
  storageBucket: "fit-traker-58887.firebasestorage.app",
  messagingSenderId: "394263401800",
  appId: "1:394263401800:web:605ad583b12cd0f7018f7d",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || "Fit Tracker";
  const body = payload.notification?.body || "";
  self.registration.showNotification(title, {
    body,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
  });
});
