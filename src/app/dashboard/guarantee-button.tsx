"use client";

import { useState, useTransition } from "react";
import { requestGuaranteeAction } from "./actions";

export function GuaranteeButton({ eligible, reason }: { eligible: boolean; reason: string | null }) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      <button
        type="button"
        disabled={!eligible || pending}
        onClick={() => start(async () => setMessage((await requestGuaranteeAction()).message))}
        className="min-h-11 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        Request my free month
      </button>
      {!eligible && reason && <p className="mt-2 text-xs text-ink-500">{reason}</p>}
      {message && <p role="status" className="mt-2 text-sm">{message}</p>}
    </div>
  );
}
