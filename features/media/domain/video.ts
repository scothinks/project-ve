// Shared words and limits for uploaded video. No server or browser APIs.
export const VIDEO_FILE_ACCEPT = "video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm,.m4v";
export const DEFAULT_MAX_VIDEO_SECONDS = 3600;
export const DEFAULT_MAX_VIDEO_BYTES = 4 * 1024 ** 3;

export type VideoSpace = {
  leftSeconds: number;
  totalSeconds: number;
  usedSeconds: number;
  uploadsPaused: boolean;
  maxVideoSeconds: number;
  maxVideoBytes: number;
  pack: { minutes: number; priceNgnKobo: number; priceUsdCents: number };
};
export type VideoRules = { requireWatching: boolean; authorsCanChange: boolean };
export type VideoStatus = {
  versionId: string;
  status: "waiting" | "ready" | "failed";
  failureReason: string | null;
  seconds: number;
  captionsStatus: "pending" | "none" | "draft" | "checked";
  owned: boolean;
  /** False while the file is still on its way from someone's browser. */
  arrived?: boolean;
};
/** What a learner's page needs to know about each video on it. */
export type LessonPageVideo = {
  versionId: string;
  seconds: number;
  required: boolean;
  transcriptCounts: boolean;
  hasCaptions: boolean;
  watchedSeconds: number;
  resumeAt: number;
  finished: boolean;
};

export function videoClock(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const rest = `${String(Math.floor(total / 60) % 60).padStart(hours ? 2 : 1, "0")}:${String(total % 60).padStart(2, "0")}`;
  return hours ? `${hours}:${rest}` : rest;
}

export function videoLength(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  if (total < 60) return `${total} second${total === 1 ? "" : "s"}`;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const words = [
    ...(hours ? [`${hours} hour${hours === 1 ? "" : "s"}`] : []),
    ...(minutes ? [`${minutes} minute${minutes === 1 ? "" : "s"}`] : []),
  ];
  return words.join(" ");
}

export function videoPackPrice(pack: VideoSpace["pack"]) {
  return `${videoLength(pack.minutes * 60)} for ₦${(pack.priceNgnKobo / 100).toLocaleString("en-NG")} a month`;
}

/** Why a chosen file can't be uploaded, or null when it can. */
export function videoFileProblem(file: { name: string; type: string; size: number }, seconds: number | null, space: VideoSpace | null) {
  if (!/^video\/(mp4|quicktime|webm|x-m4v)$/.test(file.type) && !/\.(mp4|mov|webm|m4v)$/i.test(file.name)) {
    return "Choose an MP4, MOV or WebM video.";
  }
  if (file.size <= 0) return "This file is empty. Choose another one.";
  if (file.size > (space?.maxVideoBytes ?? DEFAULT_MAX_VIDEO_BYTES)) {
    return `This file is larger than ${Math.round((space?.maxVideoBytes ?? DEFAULT_MAX_VIDEO_BYTES) / 1024 ** 3)} GB. Export a smaller version, then upload it.`;
  }
  const longest = space?.maxVideoSeconds ?? DEFAULT_MAX_VIDEO_SECONDS;
  if (seconds !== null && seconds > longest) return `${file.name} is ${videoLength(seconds)}. The longest a video can be is ${videoLength(longest)}.`;
  if (!space) return null;
  if (space.uploadsPaused) return UPLOAD_PROBLEMS.uploads_paused;
  if (seconds !== null && Math.ceil(seconds) > space.leftSeconds) {
    return space.leftSeconds > 0
      ? `${file.name} is ${videoLength(seconds)}. You have ${videoLength(space.leftSeconds)} of video space left.`
      : UPLOAD_PROBLEMS.no_video_space;
  }
  return null;
}

export const UPLOAD_PROBLEMS: Record<string, string> = {
  no_video_space: "There isn’t enough video space for this video. Choose a shorter one, or ask an admin to add hours.",
  uploads_paused: "New video uploads are paused for now. You can still reuse a video from the library.",
  too_many_uploads: "Too many videos are still uploading. Wait for some to finish, then try again.",
  video_too_large: "This video is too long or too large.",
};

export function videoFailure(reason: string | null) {
  if (reason === "over_limit") return { title: "This video is longer than your space allows", next: "Choose a shorter video, or ask an admin to add hours." };
  if (reason === "interrupted" || reason === "cancelled") return { title: "The upload didn’t finish", next: "Choose the file again to start over." };
  return { title: "This file couldn’t be read", next: "Export it again as MP4, then upload it." };
}
