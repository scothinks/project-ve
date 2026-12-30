import assert from "node:assert/strict";
import { createHmac, generateKeyPairSync, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import Mux from "@mux/mux-node";
import { captionsTranscript, formatCaptions, normalizeCaptions, parseCaptions } from "../../features/media/domain/captions.ts";
import { videoClock, videoFileProblem, videoLength } from "../../features/media/domain/video.ts";
import { createWatchReports } from "../../components/media/watch-reports.ts";
import { createWatchTracker } from "../../components/media/watch-tracker.ts";
import { mapPreviewBlock, videoCaption } from "../../features/learning/admin/lesson-page-builder-domain.ts";
const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("captions read WebVTT and SRT, survive a round trip, and never carry markup", () => {
  const vtt = "WEBVTT\n\nNOTE made by a tool\n\n1\n00:01.000 --> 00:03.500 align:start\n<v Ada>Listen &amp; wait</v>\n\n00:00:03.500 --> 00:00:05.000\nthen reply.\n\n01:00:09.000 --> 01:00:10.000\nLater.";
  const cues = parseCaptions(vtt);
  assert.deepEqual(cues.map(cue => [cue.start, cue.end, cue.text]), [[1, 3.5, "Listen & wait"], [3.5, 5, "then reply."], [3609, 3610, "Later."]]);
  assert.deepEqual(parseCaptions(formatCaptions(cues)), cues);
  assert.deepEqual(captionsTranscript(cues), ["Listen & wait then reply.", "Later."]);
  assert.equal(parseCaptions("1\r\n00:00:01,000 --> 00:00:02,000\r\nHello\r\n")[0].text, "Hello");
  assert.doesNotMatch(normalizeCaptions("WEBVTT\n\n00:01.000 --> 00:02.000\n&lt;script&gt;x&lt;/script&gt;"), /<script/);
  assert.equal(normalizeCaptions("not captions"), null);
});
test("a file is checked before it is uploaded, with a way forward", () => {
  const space = { leftSeconds: 840, totalSeconds: 18000, usedSeconds: 17160, uploadsPaused: false, maxVideoSeconds: 3600, maxVideoBytes: 1000, pack: {} };
  const file = { name: "Team day.mp4", type: "video/mp4", size: 900 };
  assert.equal(videoFileProblem(file, 800, space), null);
  assert.equal(videoFileProblem(file, 1320, space), "Team day.mp4 is 22 minutes. You have 14 minutes of video space left.");
  assert.match(videoFileProblem(file, 4000, space), /longest a video can be is 1 hour/);
  assert.match(videoFileProblem({ ...file, size: 1001 }, 10, space), /larger than/);
  assert.match(videoFileProblem({ name: "a.avi", type: "video/x-msvideo", size: 1 }, 10, space), /MP4, MOV or WebM/);
  assert.equal(videoFileProblem({ name: "clip.MOV", type: "", size: 1 }, null, space), null);
  assert.equal(videoClock(3725), "1:02:05"); assert.equal(videoClock(252), "4:12"); assert.equal(videoLength(12840), "3 hours 34 minutes");
});
test("only time that really played is reported; skipping is not watching", () => {
  const sent = []; const tracker = createWatchTracker((from, to) => sent.push([from, to]));
  for (let t = 0; t <= 12; t += 0.25) tracker.tick(t);
  tracker.tick(60); tracker.tick(61.5); tracker.stop();
  tracker.tick(5); tracker.tick(6.4); tracker.end(6.9);
  assert.deepEqual(sent, [[0, 10], [10, 12], [60, 61], [5, 7]]);
});
test("a watching report that fails is kept and tried again, even the last one", async () => {
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  const sent = []; const waits = []; const unsaved = []; let down = false;
  const reports = createWatchReports({
    onUnsaved: (value) => unsaved.push(value),
    send: async ({ from, to }) => { if (down) throw new Error("down"); sent.push([from, to]); },
    wait: (run, ms) => waits.push({ run, ms }),
  });
  reports.add({ versionId: "a", from: 0, to: 0 }); await settle();
  down = true;
  reports.add({ versionId: "a", from: 0, to: 10 }); await settle();
  assert.equal(unsaved.includes(true), false, "one missed try stays quiet");
  reports.add({ versionId: "a", from: 10, to: 14 }); await settle();
  assert.equal(unsaved.at(-1), true);
  waits[0].run(); await settle();
  assert.equal(waits.length, 2, "an older timer does not add another try");
  down = false; waits[1].run(); await settle();
  assert.deepEqual(sent, [[0, 0], [0, 14]]); assert.equal(unsaved.at(-1), false);
  down = true; reports.add({ versionId: "a", from: 20, to: 21 });
  for (let i = 2; i < 7; i += 1) { await settle(); waits[i]?.run(); }
  await settle(); assert.equal(waits.length, 7, "tries stop rather than run forever");
  down = false; reports.retry(); await settle(); assert.deepEqual(sent.at(-1), [20, 21]);
});
test("a video caption saved under the wrong name is recovered, not lost", () => {
  assert.equal(videoCaption({ transcript: "Typed as a caption" }), "Typed as a caption");
  assert.equal(videoCaption({ caption: "Kept", transcript: "Old" }), "Kept");
  const block = mapPreviewBlock({ id: "1", block_type: "video", payload: { src: "/api/media/x", hosted: true, poster: "https://example.test/p.png", transcript: "Shown" } });
  assert.deepEqual([block.hosted, block.poster, block.caption], [true, "https://example.test/p.png", "Shown"]);
  const route = read("app/api/admin/learning/builder/route.ts");
  const video = route.slice(route.indexOf('if (blockType === "video")'), route.indexOf('if (blockType === "audio")'));
  for (const field of ["poster", "watching", "transcriptCounts", "hosted", "videoCaption(payload)"]) assert.ok(video.includes(field), field);
  assert.doesNotMatch(video, /transcript:/);
});
test("video events need a fresh signature over the exact body", async () => {
  const secret = randomBytes(24).toString("hex"); const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const mux = new Mux({ tokenId: "test", tokenSecret: "test", jwtSigningKey: "test", jwtPrivateKey: Buffer.from(privateKey.export({ type: "pkcs1", format: "pem" })).toString("base64") });
  const body = JSON.stringify({ type: "video.asset.ready", data: {} });
  const headers = (content, at = Math.floor(Date.now() / 1000), key = secret) => new Headers({ "mux-signature": `t=${at},v1=${createHmac("sha256", key).update(`${at}.${content}`).digest("hex")}` });
  assert.equal((await mux.webhooks.unwrap(body, headers(body), secret)).type, "video.asset.ready");
  await assert.rejects(mux.webhooks.unwrap(body + " ", headers(body), secret));
  await assert.rejects(mux.webhooks.unwrap(body, headers(body, undefined, "other"), secret));
  await assert.rejects(mux.webhooks.unwrap(body, headers(body, Math.floor(Date.now() / 1000) - 3600), secret), "an old event cannot be replayed");
  await assert.rejects(mux.webhooks.unwrap(body, new Headers(), secret));
});
test("hosted video keeps the existing media access boundary", () => {
  const playback = read("features/media/server/video-playback.ts");
  assert.ok(playback.indexOf('.rpc("media_delivery"') < playback.indexOf("return hostedVideo("));
  for (const route of ["playback", "poster"]) assert.match(read(`app/api/media/[versionId]/${route}/route.ts`), /await allowedVideo\(/);
  const webhook = read("app/api/webhooks/mux/route.ts");
  assert.ok(webhook.indexOf("await readVideoWebhook(body") < webhook.indexOf("settleVideoAsset(event"));
  // Provider ids and keys stay in one server-only module.
  const provider = read("features/media/server/video-provider.ts");
  assert.match(provider, /^import "server-only"/); assert.match(provider, /playback_policies: \["signed"\]/);
  assert.doesNotMatch(read("components/media/HostedVideo.tsx") + read("components/admin/video/VideoUploadsProvider.tsx"), /MUX_|playbackId/);
  assert.match(read("components/media/HostedVideo.tsx"), /preload="none"/);
  const lesson = read("features/learning/application/lesson-delivery-page.tsx");
  assert.equal(lesson.match(/rpc\("lesson_page_videos"/g)?.length, 1, "one read covers every video on a page");
});
