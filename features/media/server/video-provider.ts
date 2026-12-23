import "server-only";
import Mux from "@mux/mux-node";

// The only module that talks to Mux. Everything else works with video ids and
// asks the database who may see them.
export class VideoUnavailableError extends Error {}

/** Browser tests point every Mux address at one local stand-in. */
function localOrigin() {
  return process.env.PROJECT_VE_LOCAL_E2E === "1" ? process.env.MUX_LOCAL_ORIGIN : undefined;
}

function client() {
  const { MUX_TOKEN_ID: tokenId, MUX_TOKEN_SECRET: tokenSecret, MUX_SIGNING_KEY: jwtSigningKey, MUX_PRIVATE_KEY: jwtPrivateKey } = process.env;
  if (!tokenId || !tokenSecret || !jwtSigningKey || !jwtPrivateKey) {
    throw new VideoUnavailableError("Video isn’t set up yet.");
  }
  return new Mux({ tokenId, tokenSecret, jwtSigningKey, jwtPrivateKey, baseURL: localOrigin(), timeout: 15_000, maxRetries: 1 });
}

export function videoConfigured() {
  try { return Boolean(client()); } catch { return false; }
}

export async function createVideoUpload(videoId: string, corsOrigin: string) {
  const upload = await client().video.uploads.create({
    cors_origin: corsOrigin,
    // Matches the time a reservation is held in the database.
    timeout: 24 * 60 * 60,
    new_asset_settings: {
      playback_policies: ["signed"],
      video_quality: "basic",
      max_resolution_tier: "1080p",
      passthrough: videoId,
      inputs: [{ generated_subtitles: [{ language_code: "en", name: "English" }] }],
    },
  });
  if (!upload.url) throw new Error("The upload address is missing.");
  return { uploadId: upload.id, uploadUrl: upload.url };
}

export function readVideoUpload(uploadId: string) {
  return client().video.uploads.retrieve(uploadId);
}

export function readVideoAsset(assetId: string) {
  return client().video.assets.retrieve(assetId);
}

export async function cancelVideoUpload(uploadId: string) {
  await client().video.uploads.cancel(uploadId);
}

/** Deleting something already gone counts as done, so retries are safe. */
export async function deleteVideoAsset(assetId: string) {
  try { await client().video.assets.delete(assetId); }
  catch (error) { if (!(error instanceof Mux.NotFoundError)) throw error; }
}

const TOKEN_MARGIN_SECONDS = 30 * 60;

/** Lasts long enough to watch once with pauses; the player asks again after that. */
export async function signedStreamUrl(playbackId: string, seconds: number) {
  const token = await client().jwt.signPlaybackId(playbackId, { type: "video", expiration: `${Math.ceil(seconds) + TOKEN_MARGIN_SECONDS}s` });
  return `${localOrigin() ?? "https://stream.mux.com"}/${playbackId}.m3u8?token=${token}`;
}

export async function fetchVideoPoster(playbackId: string) {
  const token = await client().jwt.signPlaybackId(playbackId, { type: "thumbnail", expiration: "60s", params: { width: "960" } });
  return fetch(`${localOrigin() ?? "https://image.mux.com"}/${playbackId}/thumbnail.webp?token=${token}`, { cache: "no-store" });
}

export function generatedCaptionTrack(asset: Pick<Mux.Video.Asset, "tracks">) {
  return asset.tracks?.find((track) => track.type === "text" && track.text_source === "generated_vod");
}

/**
 * Takes the automatic captions into our own record, then removes Mux's copy:
 * otherwise players would list both, and corrections would only reach one.
 */
export async function takeGeneratedCaptions(assetId: string, playbackId: string, trackId: string) {
  const token = await client().jwt.signPlaybackId(playbackId, { type: "video", expiration: "60s" });
  const response = await fetch(`${localOrigin() ?? "https://stream.mux.com"}/${playbackId}/text/${trackId}.vtt?token=${token}`, { cache: "no-store" });
  if (!response.ok) throw new Error("The automatic captions could not be read.");
  return {
    vtt: await response.text(),
    removeOriginal: () => client().video.assets.deleteTrack(assetId, trackId).catch(() => undefined),
  };
}

/** Checks the signature and its age against the exact bytes received. */
export async function readVideoWebhook(body: string, headers: Headers) {
  const secret = process.env.MUX_WEBHOOK_SECRET;
  if (!secret) throw new VideoUnavailableError("Video events aren’t set up yet.");
  return client().webhooks.unwrap(body, headers, secret);
}
