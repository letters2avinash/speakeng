/**
 * Draws the Speaking Score card in the browser, as a PNG. No server step, so it works on any phone.
 * Layout matches the on-screen score: the overall score, and the parts of the score.
 */
export type CardData = {
  overall: number;
  band: string;
  sub: Array<[string, number]>;
};

export function drawScoreCard(data: CardData): string {
  const size = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");

  ctx.fillStyle = "#0B1020";
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = "#A5B4FC";
  ctx.font = "600 40px system-ui, sans-serif";
  ctx.fillText("SpeakEng · Speaking Score", 80, 110);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 260px system-ui, sans-serif";
  ctx.fillText(String(data.overall), 80, 420);
  ctx.fillStyle = "#CBD5E1";
  ctx.font = "500 56px system-ui, sans-serif";
  ctx.fillText("/ 100", 80 + ctx.measureText(String(data.overall)).width + 30, 400);

  ctx.fillStyle = "#F59E0B";
  ctx.font = "600 44px system-ui, sans-serif";
  ctx.fillText(data.band, 80, 500);

  const cols = 3;
  const colW = (size - 160) / cols;
  data.sub.forEach(([label, value], i) => {
    const x = 80 + (i % cols) * colW;
    const y = 600 + Math.floor(i / cols) * 190;
    ctx.fillStyle = "#94A3B8";
    ctx.font = "500 32px system-ui, sans-serif";
    ctx.fillText(label, x, y);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 78px system-ui, sans-serif";
    ctx.fillText(String(value), x, y + 90);
  });

  ctx.fillStyle = "#CBD5E1";
  ctx.font = "500 34px system-ui, sans-serif";
  ctx.fillText("speakeng.fun", 80, size - 80);

  return canvas.toDataURL("image/png");
}
