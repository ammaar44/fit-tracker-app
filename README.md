# Fit Tracker — Web App

This is your fitness/habits/mood tracker, ported from the Claude artifact into a real,
standalone web app. The only functional change: data now saves to **Firebase Firestore**
(a real cloud database) instead of the Claude-only `window.storage` API, so it works for
anyone, anywhere, and survives closing the tab, clearing cache (mostly), or switching devices
on the same browser profile.

No login screen yet — every visitor is silently signed in "anonymously" by Firebase the
first time they open the app, and that identity is remembered by the browser. Their data is
tied to that identity from then on. Adding real Google/phone login later is a small addition
on top of this (it upgrades the same account — nothing is lost).

## 1. Create a free Firebase project (~5 minutes)

1. Go to https://console.firebase.google.com and click **Add project**. Name it anything.
2. Once created, click the **web icon (`</>`)** on the project overview page to register a web app.
3. Copy the `firebaseConfig` values shown (apiKey, authDomain, etc.) — you'll need them in step 3.
4. In the left sidebar, go to **Build > Authentication > Get started**, click the **Sign-in method**
   tab, and enable **Anonymous**.
5. Go to **Build > Firestore Database > Create database**. Choose any region close to you,
   and start in **production mode**.
6. In the **Rules** tab of Firestore, replace the default rules with the contents of
   `firestore.rules` (already written for you in this project) and click **Publish**.

## 2. Configure the project

```bash
cp .env.example .env
```

Paste the values you copied from Firebase into `.env`. Every `VITE_FIREBASE_...` line needs a value.

## 3. Run it locally

```bash
npm install
npm run dev
```

Open the URL it prints (usually `http://localhost:5173`). Try adding a habit or logging water,
then refresh the page — it should still be there. That's Firestore working.

## 4. Deploy it so anyone can use it

Easiest path is **Vercel** (free tier is plenty for this):

1. Push this folder to a GitHub repo.
2. Go to https://vercel.com, sign in with GitHub, click **Add New > Project**, pick the repo.
3. Under **Environment Variables**, add the same six `VITE_FIREBASE_...` values from your `.env`.
4. Click **Deploy**. You'll get a real URL (e.g. `your-app.vercel.app`) anyone can open on any
   phone or computer.

Netlify works the same way if you'd rather use that.

## What's disabled, and why

The original artifact had an "AI estimate / AI suggest" feature for meals that called Anthropic's
API directly from the browser. That only works inside the Claude.ai sandbox — a real deployed
app can't safely hold an API key in client-side code, so it's been turned into a friendly
"not available" message (the manual "Add meal" flow still works fine). If you want that feature
back, it needs a small serverless function (e.g. a Firebase Cloud Function) that holds the API
key server-side — happy to build that separately if you want it.

## What's next (optional, whenever you're ready)

- **Real login (Google / phone number)**: adds an account picker so people can access their
  data from multiple devices, not just one browser. This upgrades the existing anonymous
  account, so no data is lost when you add it.
- **Installable app / PWA**: a few files to make "Add to Home Screen" installable on phones.
- **Native Android/iOS app**: wrap this same code with Capacitor for the app stores.
