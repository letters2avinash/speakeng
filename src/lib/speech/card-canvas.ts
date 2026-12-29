/**
 * Draws the Speaking Score card in the browser, as a PNG. No server step, so it works on any phone.
 */
export type CardData = {
  overall: number;
  band: string;
  sub: Array<[string, number]>;
};

export type CardProfile = { name: string; avatarUrl: string | null };

const FONT = "system-ui, -apple-system, Roboto, Arial, sans-serif";

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function drawScoreCard(data: CardData, profile?: CardProfile): Promise<string> {
  const size = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");

  ctx.fillStyle = "#0B1020";
  ctx.fillRect(0, 0, size, size);

  // Header
  ctx.fillStyle = "#A5B4FC";
  ctx.font = `600 40px ${FONT}`;
  ctx.fillText("SpeakEng · Speaking Score", 80, 110);

  // Overall score. Measure the number first, then place "/ 100" right after it.
  const scoreText = String(data.overall);
  ctx.font = `700 260px ${FONT}`;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(scoreText, 80, 420);
  const scoreWidth = ctx.measureText(scoreText).width;
  ctx.font = `500 56px ${FONT}`;
  ctx.fillStyle = "#CBD5E1";
  ctx.fillText("/ 100", 80 + scoreWidth + 24, 400);

  ctx.fillStyle = "#F59E0B";
  ctx.font = `600 44px ${FONT}`;
  ctx.fillText(data.band, 80, 500);

  // Parts of the score
  const cols = 3;
  const colW = (size - 160) / cols;
  data.sub.forEach(([label, value], i) => {
    const x = 80 + (i % cols) * colW;
    const y = 590 + Math.floor(i / cols) * 165;
    ctx.fillStyle = "#94A3B8";
    ctx.font = `500 32px ${FONT}`;
    ctx.fillText(label, x, y);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 78px ${FONT}`;
    ctx.fillText(String(value), x, y + 90);
  });

  // Top right: the learner's photo and name, if available.
  if (profile) {
    const cx = size - 170;
    const cy = 170;
    const r = 90;
    const img = profile.avatarUrl ? await loadImage(profile.avatarUrl) : null;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    if (img) {
      ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
    } else {
      ctx.fillStyle = "#312E81";
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 90px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillText((profile.name.trim().charAt(0) || "L").toUpperCase(), cx, cy + 32);
      ctx.textAlign = "start";
    }
    ctx.restore();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `600 40px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(profile.name.split(" ")[0] || "Learner", cx, cy + r + 56);
    ctx.textAlign = "start";
  }

  // Message and app name
  ctx.fillStyle = "#E2E8F0";
  ctx.font = `500 40px ${FONT}`;
  ctx.fillText("Look at my Speaking Score on SpeakEng.", 80, 975);
  ctx.fillText("Can you beat it?", 80, 1025);
  ctx.fillStyle = "#A5B4FC";
  ctx.font = `600 36px ${FONT}`;
  ctx.fillText("speakeng.fun", 80, 1072);

  return canvas.toDataURL("image/png");
}
