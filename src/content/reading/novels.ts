// Our own micro-novels (copyright SpeakEng). Each novel has 50 chapters of about 250 words.
// The chapters live in data files under ./chapters.
import lanternKeeper from "./chapters/the-lantern-keeper.json";
import saltAndSignal from "./chapters/salt-and-signal.json";

export type Chapter = { no: number; title: string; paragraphs: string[] };
export type Novel = { slug: string; title: string; genre: string; blurb: string; chapters: Chapter[] };

const data = [
  { slug: "the-lantern-keeper", ...lanternKeeper },
  { slug: "salt-and-signal", ...saltAndSignal },
];

export const NOVELS: Novel[] = data.map((n) => ({
  slug: n.slug,
  title: n.title,
  genre: n.genre,
  blurb: n.blurb,
  chapters: n.chapters as Chapter[],
}));
