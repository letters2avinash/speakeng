"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { registerWebinarAction, unregisterWebinarAction } from "./actions";

export function RegisterButton({ webinarId, registered, signedIn }: { webinarId: string; registered: boolean; signedIn: boolean }) {
  const [isIn, setIsIn] = useState(registered);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!signedIn) {
    return <Link href="/auth/sign-in?next=/live" className="inline-flex min-h-11 items-center rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white">Sign in to register</Link>;
  }
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = isIn ? await unregisterWebinarAction(webinarId) : await registerWebinarAction(webinarId);
            setMessage(r.message);
            if (r.ok) setIsIn(!isIn);
          })
        }
        className={`min-h-11 rounded-lg px-4 text-sm font-semibold ${isIn ? "border border-ink-950" : "bg-ink-950 text-white"}`}
      >
        {isIn ? "Cancel my registration" : "Register"}
      </button>
      {message && <p role="status" className="mt-2 text-sm">{message}</p>}
    </div>
  );
}
