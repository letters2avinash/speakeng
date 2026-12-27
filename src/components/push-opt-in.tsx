"use client";

import { useState } from "react";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

/** Asks for notification permission only when the learner taps the button. Never on page load. */
export function PushOptIn() {
  const [state, setState] = useState<"idle" | "working" | "on" | "unsupported" | "denied" | "error">("idle");
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!key) return null;
  return (
    <div className="rounded-2xl border border-ink-200 p-4">
      <p className="font-semibold">Get reminders</p>
      <p className="mt-1 text-sm text-ink-700">Get a daily practice reminder and session alerts.</p>
      <button
        type="button"
        disabled={state === "working" || state === "on"}
        className="mt-3 min-h-11 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white disabled:opacity-60"
        onClick={async () => {
          if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setState("unsupported");
          setState("working");
          try {
            const perm = await Notification.requestPermission();
            if (perm !== "granted") return setState("denied");
            const reg = await navigator.serviceWorker.ready;
            const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
            const json = sub.toJSON();
            const res = await fetch("/api/push/subscribe", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
            });
            setState(res.ok ? "on" : "error");
          } catch {
            setState("error");
          }
        }}
      >
        {state === "on" ? "Reminders are on" : "Turn on reminders"}
      </button>
      {state === "denied" && <p className="mt-2 text-xs text-ink-500">Notifications are blocked. You can allow them in your browser settings.</p>}
      {state === "unsupported" && <p className="mt-2 text-xs text-ink-500">Your browser does not support reminders. On iPhone, add SpeakEng to your Home Screen first.</p>}
      {state === "error" && <p className="mt-2 text-xs text-danger-600">We could not turn reminders on. Try again.</p>}
    </div>
  );
}
