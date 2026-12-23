import { createHmac, createPublicKey, randomUUID, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage } from 'node:http';
import path from 'node:path';
import type { APIRequestContext } from '@playwright/test';

const fixture = (name: string) => readFileSync(path.join(process.cwd(), 'tests/e2e/fixtures/hosted-video', name));
export const lessonFile = () => ({ name: 'Listening circle.webm', mimeType: 'video/webm', buffer: fixture('lesson.webm') });
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j7l8AAAAASUVORK5CYII=', 'base64');
type Track = { id: string; type: string; text_source?: string; status?: string };
type Asset = { id: string; status: string; upload_id: string; passthrough: string; duration: number; playback_ids: { id: string; policy: string }[]; tracks: Track[] };
type Upload = { id: string; status: string; asset_id?: string; new_asset_settings: { passthrough: string }; bytes: number };

/** Stands in for Mux: its API, file upload, signed streams and events. */
export async function videoProvider() {
  const { MUX_LOCAL_ORIGIN: origin, MUX_PRIVATE_KEY: key, MUX_WEBHOOK_SECRET: secret } = process.env;
  if (!origin || !key || !secret) throw new Error('Run this through npm run test:e2e.');
  const publicKey = createPublicKey(Buffer.from(key, 'base64').toString());
  const uploads = new Map<string, Upload>(); const assets = new Map<string, Asset>(); const deleted: string[] = []; const streamed: string[] = [];
  let failNextStream = false;
  const signed = (url: URL, subject: string, audience: string) => {
    const [header, payload, signature] = (url.searchParams.get('token') ?? '').split('.');
    if (!signature || !verify('RSA-SHA256', Buffer.from(`${header}.${payload}`), publicKey, Buffer.from(signature, 'base64url'))) return false;
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return claims.sub === subject && claims.aud === audience && claims.exp * 1000 > Date.now();
  };
  const body = async (request: IncomingMessage) => { const chunks: Buffer[] = []; for await (const chunk of request) chunks.push(chunk as Buffer); return Buffer.concat(chunks); };
  const server = createServer(async (request, response) => {
    const url = new URL(request.url!, origin); const parts = url.pathname.split('/').filter(Boolean);
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*', 'Access-Control-Expose-Headers': '*' };
    const reply = (status: number, data?: Buffer | string, type = 'application/json') => { response.writeHead(status, { ...cors, 'Content-Type': type }); response.end(data); };
    const json = (data: unknown) => reply(200, JSON.stringify({ data }));
    const sent = await body(request);
    if (request.method === 'OPTIONS') return reply(204);
    if (parts[0] === 'video') {
      if (parts[2] === 'uploads') {
        if (request.method === 'POST') {
          const id = randomUUID(); uploads.set(id, { id, status: 'waiting', new_asset_settings: JSON.parse(sent.toString()).new_asset_settings, bytes: 0 });
          return json({ ...uploads.get(id), url: `${origin}/upload/${id}` });
        }
        const upload = uploads.get(parts[3]); if (!upload) return reply(404, '{}');
        if (parts[4] === 'cancel') upload.status = 'cancelled';
        return json(upload);
      }
      const asset = assets.get(parts[3]); if (!asset) return reply(404, '{}');
      if (request.method === 'DELETE') {
        if (parts[4] === 'tracks') asset.tracks = asset.tracks.filter(track => track.id !== parts[5]); else { assets.delete(asset.id); deleted.push(asset.id); }
        return reply(204);
      }
      return json(asset);
    }
    if (parts[0] === 'upload') { const upload = uploads.get(parts[1])!; upload.bytes += sent.length; return reply(200); }
    if (/^(part\d|init)\./.test(parts[0])) return reply(200, fixture(parts[0]), 'video/mp4');
    const playbackId = parts[0].replace('.m3u8', '');
    if (parts[0].endsWith('.m3u8')) {
      if (failNextStream) { failNextStream = false; return reply(403); }
      if (!signed(url, playbackId, 'v')) return reply(403);
      streamed.push(playbackId); return reply(200, fixture('stream.m3u8'), 'application/vnd.apple.mpegurl');
    }
    if (parts[1] === 'text') return signed(url, playbackId, 'v') ? reply(200, 'WEBVTT\n\n00:00.000 --> 00:04.000\nSit in a sircle.\n\n00:04.000 --> 00:11.000\nOne person speaks at a time.\n', 'text/vtt') : reply(403);
    return signed(url, playbackId, 't') ? reply(200, png, 'image/png') : reply(403);
  });
  await new Promise<void>(resolve => server.listen(Number(new URL(origin).port), '127.0.0.1', resolve));
  return {
    uploads, assets, deleted, streamed,
    failNextStream() { failNextStream = true; },
    /** The file has arrived and been prepared. */
    prepare(uploadId: string, fields: Partial<Asset> = {}) {
      const upload = uploads.get(uploadId)!; const id = randomUUID();
      const asset: Asset = { id, status: 'ready', upload_id: uploadId, passthrough: upload.new_asset_settings.passthrough, duration: 12, playback_ids: [{ id: randomUUID().replaceAll('-', ''), policy: 'signed' }], tracks: [{ id: 'picture', type: 'video' }], ...fields };
      assets.set(id, asset); upload.status = 'asset_created'; upload.asset_id = id; return asset;
    },
    async event(request: APIRequestContext, baseURL: string, type: string, data: object, { at = Math.floor(Date.now() / 1000), tamper = '' } = {}) {
      const content = JSON.stringify({ type, id: randomUUID(), data });
      const signature = createHmac('sha256', secret).update(`${at}.${content}`).digest('hex');
      return (await request.post(`${baseURL}/api/webhooks/mux`, { data: content + tamper, headers: { 'Content-Type': 'application/json', 'mux-signature': `t=${at},v1=${signature}` } })).status();
    },
    close: () => new Promise<void>(resolve => { server.closeAllConnections(); server.close(() => resolve()); }),
  };
}
