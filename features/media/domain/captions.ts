// WebVTT, and SRT files people already have, as plain cues an editor can correct.
export type CaptionCue = { start: number; end: number; text: string };

const TIME = /(?:(\d{1,3}):)?(\d{2}):(\d{2})[.,](\d{3})/;
const TIMING = new RegExp(`^\\s*${TIME.source}\\s*-->\\s*${TIME.source}`);

function seconds(parts: (string | undefined)[]) {
  return Number(parts[0] ?? 0) * 3600 + Number(parts[1]) * 60 + Number(parts[2]) + Number(parts[3]) / 1000;
}

function plainText(value: string) {
  return value.replace(/<[^>]*>/g, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();
}

export function parseCaptions(source: string): CaptionCue[] {
  const cues: CaptionCue[] = [];
  for (const block of source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
    const lines = block.split("\n");
    const at = lines.findIndex((line) => TIMING.test(line));
    if (at < 0) continue;
    const match = TIMING.exec(lines[at])!;
    const cue = { start: seconds(match.slice(1, 5)), end: seconds(match.slice(5, 9)), text: plainText(lines.slice(at + 1).join("\n")) };
    if (cue.text && cue.end > cue.start) cues.push(cue);
  }
  return cues.sort((a, b) => a.start - b.start);
}

function timestamp(value: number) {
  const total = Math.round(value * 1000);
  const pad = (part: number, length = 2) => String(part).padStart(length, "0");
  return `${pad(Math.floor(total / 3_600_000))}:${pad(Math.floor(total / 60_000) % 60)}:${pad(Math.floor(total / 1000) % 60)}.${pad(total % 1000, 3)}`;
}

export function formatCaptions(cues: CaptionCue[]) {
  return `WEBVTT\n\n${cues.filter((cue) => cue.text.trim()).map((cue) =>
    `${timestamp(cue.start)} --> ${timestamp(cue.end)}\n${cue.text.trim().replace(/\n{2,}/g, "\n").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}`).join("\n\n")}\n`;
}

/** Plain, well-formed WebVTT, or null when nothing readable is there. */
export function normalizeCaptions(source: string) {
  const cues = parseCaptions(source);
  return cues.length ? formatCaptions(cues) : null;
}

/** Reads as prose: a new paragraph wherever the speaker pauses. */
export function captionsTranscript(cues: CaptionCue[]) {
  const paragraphs: string[] = [];
  let previousEnd = Number.NEGATIVE_INFINITY;
  for (const cue of cues) {
    const text = cue.text.replace(/\s+/g, " ");
    if (cue.start - previousEnd > 2 || paragraphs.length === 0) paragraphs.push(text);
    else paragraphs[paragraphs.length - 1] += ` ${text}`;
    previousEnd = cue.end;
  }
  return paragraphs;
}
