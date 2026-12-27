"use client";

import { useTransition, useState } from "react";
import { cancelSlotAction } from "./actions";

export function CancelSlot({ slotId }: { slotId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      <button type="button" disabled={pending} onClick={() => start(async () => setMsg((await cancelSlotAction(slotId)).message))} className="text-sm text-danger-600 underline">Cancel slot</button>
      {msg && <p className="text-xs">{msg}</p>}
    </div>
  );
}
