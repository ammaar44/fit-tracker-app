import { getUser } from "./firebase";

function friendlyStatus(status, serverMsg) {
  if (serverMsg) return serverMsg;
  if (status === 401) return "Please sign in again.";
  if (status === 404) return "AI isn't available here yet. It works on the deployed site (or with `vercel dev`).";
  if (status === 429) return "The free AI limit was reached for now. Try again in a bit.";
  return "Something went wrong. Please try again.";
}

/** callAI("food", { image, hint }) -> { ok:true, text?, data? } | { ok:false, error } */
export async function callAI(task, payload = {}) {
  try {
    const user = await getUser();
    const token = await user.getIdToken();
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ task, ...payload }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: friendlyStatus(res.status, body.error) };
    return { ok: true, ...body };
  } catch (e) {
    console.error("AI call failed", task, e);
    return { ok: false, error: "Can't reach the AI right now. Check your internet connection." };
  }
}

function drawScaled(source, w, h, maxSide, quality) {
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw; canvas.height = ch;
  canvas.getContext("2d").drawImage(source, 0, 0, cw, ch);
  return canvas.toDataURL("image/jpeg", quality).split(",")[1];
}

/** Photo file (from <input type=file>) -> small base64 JPEG (no data: prefix). */
export function fileToBase64(file, maxSide = 1024, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try { resolve(drawScaled(img, img.naturalWidth, img.naturalHeight, maxSide, quality)); }
      catch (e) { reject(e); }
      finally { URL.revokeObjectURL(url); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read image")); };
    img.src = url;
  });
}

/** Live <video> -> small base64 JPEG. Also returns a tiny grayscale signature for change detection. */
export function videoFrame(video, maxSide = 512, quality = 0.6) {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) return null;
  const image = drawScaled(video, w, h, maxSide, quality);
  const c = document.createElement("canvas");
  c.width = 16; c.height = 16;
  const ctx = c.getContext("2d");
  ctx.drawImage(video, 0, 0, 16, 16);
  const px = ctx.getImageData(0, 0, 16, 16).data;
  const sig = new Array(256);
  for (let i = 0; i < 256; i++) sig[i] = (px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]) / 3;
  return { image, sig };
}

export function sigDiff(a, b) {
  if (!a || !b) return 255;
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s / a.length;
}
