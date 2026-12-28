"use client";

import { useEffect, useState } from "react";

type Photo = { url: string; credit: string; creditUrl: string; source: "unsplash" | "pexels" };

/** Shows one photo for a Scene Sketch prompt, with the photographer's credit and a link. */
export function ScenePhoto({ text }: { text: string }) {
  const [photo, setPhoto] = useState<Photo | null>(null);

  useEffect(() => {
    let alive = true;
    setPhoto(null);
    fetch(`/api/scene-image?text=${encodeURIComponent(text)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => alive && setPhoto(p))
      .catch(() => alive && setPhoto(null));
    return () => {
      alive = false;
    };
  }, [text]);

  if (!photo) return null;
  const from = photo.source === "unsplash" ? "Unsplash" : "Pexels";
  return (
    <figure className="overflow-hidden rounded-2xl">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.url} alt="" className="aspect-video w-full object-cover" loading="lazy" />
      <figcaption className="px-1 pt-2 text-xs text-ink-500">
        Photo by{" "}
        <a href={photo.creditUrl} target="_blank" rel="noopener noreferrer" className="underline">{photo.credit}</a> on {from}
      </figcaption>
    </figure>
  );
}
