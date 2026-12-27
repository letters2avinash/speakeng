"use client";

import { useState, useTransition } from "react";
import { issueCertificateAction } from "@/app/learn/actions";

export function CertificateButton({ courseId, coursePath }: { courseId: string; coursePath: string }) {
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      {code ? (
        <a href={`/certificates/${code}`} className="font-semibold underline">View your certificate ({code})</a>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => {
            const r = await issueCertificateAction(courseId, coursePath);
            if (r.ok && r.data) setCode(r.data.code);
            else if (!r.ok) setError(r.error);
          })}
          className="min-h-11 rounded-lg border border-ink-950 px-4 font-semibold"
        >
          Get certificate
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-danger-600">{error}</p>}
    </div>
  );
}
