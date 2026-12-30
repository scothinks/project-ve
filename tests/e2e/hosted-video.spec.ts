import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { createServerClient } from '@supabase/ssr';
import { checked, mediaFixture } from '../support/media-browser';
import { lessonFile, videoProvider } from '../support/video-provider';

type Fixture = Awaited<ReturnType<typeof mediaFixture>>;
/** Hours are added by a platform admin, as they are for a real organisation. */
async function addHours(f: Fixture) {
  checked(await f.service.from('profiles').update({ role: 'admin' }).eq('id', f.userId));
  const added = await f.editor.rpc('admin_add_video_hours', { p_organization_id: f.organizationId, p_minutes: 300, p_paid_through: new Date(Date.now() + 30 * 864e5).toISOString(), p_reference: `e2e-${randomUUID()}` });
  checked(await f.service.from('profiles').update({ role: 'learner' }).eq('id', f.userId));
  if (added.error) throw new Error(added.error.message);
}
async function learner(f: Fixture, browser: import('@playwright/test').Browser, baseURL: string) {
  const email = `video-learner-${randomUUID()}@example.test`; const password = randomUUID() + randomUUID();
  const user = checked(await f.service.auth.admin.createUser({ email, password, email_confirm: true })).user!;
  checked(await f.service.from('organization_memberships').insert({ organization_id: f.organizationId, user_id: user.id, role: 'learner', status: 'active' }));
  const cookies: { name: string; value: string }[] = [];
  const session = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { cookies: { getAll: () => [], setAll: c => { cookies.push(...c); } } });
  checked(await session.auth.signInWithPassword({ email, password }));
  const context = await browser.newContext(); await context.addCookies(cookies.map(c => ({ ...c, url: baseURL, sameSite: 'Lax' as const })));
  return { context, session, remove: async () => { await context.close(); await f.service.auth.admin.deleteUser(user.id, true); } };
}
async function playTo(page: Page, seconds: number) {
  await page.getByRole('button', { name: /^Play / }).first().click();
  await expect.poll(() => page.locator('video').first().evaluate(v => (v as HTMLVideoElement).currentTime), { timeout: 25000 }).toBeGreaterThanOrEqual(seconds);
}

test('an editor fills an AI video spot, and a learner watches it to continue', async ({ browser, baseURL }) => {
  test.setTimeout(180000);
  const provider = await videoProvider(); const f = await mediaFixture(browser, baseURL!, true);
  let viewer: Awaited<ReturnType<typeof learner>> | null = null; let versionId = '';
  try {
    await addHours(f);
    const intent = { version: 1, kind: 'video', purpose: 'Show a listening circle in progress.', aspectRatio: '16:9', required: false, style: 'inherit' };
    // The suggested spot is empty, and that never stops a lesson being published.
    const target = await f.lesson([{ block_type: 'text', payload: { body: 'Listen first.' } }, { block_type: 'video', payload: { src: '', mediaIntent: intent } }]);
    const page = await f.context.newPage(); await page.goto(`${baseURL}/admin/courses/lessons/${target.lesson}`);
    await expect(page.getByText('Show a listening circle in progress.').first()).toBeVisible();
    await page.getByRole('button', { name: /^Add a video/ }).click();
    const panel = page.getByRole('dialog', { name: 'Add a video' });
    await expect(panel.getByText('5 hours of video space left.')).toBeVisible();
    await panel.locator('input[type=file]').setInputFiles(lessonFile());
    await expect(panel.getByRole('alert')).toHaveText('Confirm you have permission to use this video first.');
    await panel.getByLabel('I have permission to use this video in Project VE.').check();
    await panel.locator('input[type=file]').setInputFiles(lessonFile());
    await expect(panel).toBeHidden();
    await expect.poll(() => [...provider.uploads.values()][0]?.bytes).toBe(lessonFile().buffer.length);
    await expect(page.getByText('Getting your video ready').or(page.getByText('Waiting for the upload'))).toBeVisible();
    const [uploadId] = [...provider.uploads.keys()];

    // Drafts save while it processes; publishing waits and says why.
    await page.getByLabel('Video caption').fill('A circle of six');
    await page.getByRole('button', { name: /^Publish/ }).first().click();
    await expect(page.getByText('A video in this lesson is still getting ready. Publish again in a few minutes.')).toBeVisible();

    // Events: forged and old ones are refused, repeats are harmless.
    const asset = provider.prepare(uploadId, { tracks: [{ id: 'picture', type: 'video' }, { id: 'words', type: 'text', text_source: 'generated_vod', status: 'ready' }] });
    expect(await provider.event(f.context.request, baseURL!, 'video.asset.ready', asset, { tamper: ' ' })).toBe(401);
    expect(await provider.event(f.context.request, baseURL!, 'video.asset.ready', asset, { at: Math.floor(Date.now() / 1000) - 3600 })).toBe(401);
    expect(await provider.event(f.context.request, baseURL!, 'video.asset.ready', asset)).toBe(204);
    expect(await provider.event(f.context.request, baseURL!, 'video.asset.ready', asset)).toBe(204);
    expect(asset.tracks.map(track => track.id)).toEqual(['picture']);
    expect(provider.deleted).toEqual([]);

    await expect(page.getByText('Captions were drafted automatically and haven’t been checked.')).toBeVisible({ timeout: 15000 });
    await page.getByRole('button', { name: 'Check captions' }).click();
    await page.getByLabel('Caption at 0:00').fill('Sit in a circle.');
    await page.getByRole('button', { name: 'Save as checked' }).click();
    await expect(page.getByText('Captions checked.')).toBeVisible();
    await page.getByLabel(/^Yes, the video is the lesson/).check();
    await page.getByRole('button', { name: /^Publish/ }).first().click();
    await expect(page.getByText('Lesson published')).toBeVisible();
    const saved = checked(await f.editor.from('lessons').select('published_snapshot').eq('id', target.lesson).single()).published_snapshot;
    const block = saved.blocks.find((item: { block_type: string }) => item.block_type === 'video').payload;
    expect(block).toMatchObject({ hosted: true, watching: 'required', caption: 'A circle of six', mediaIntent: { purpose: intent.purpose } });
    expect(block.transcript).toBeUndefined();
    versionId = block.src.split('/').pop();

    // Reuse needs no second upload.
    await page.goto(`${baseURL}/admin/media`);
    await page.getByRole('button', { name: 'Add video' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Media library' }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: /Listening circle/ })).toContainText('0:12');

    // Nobody outside the course can get a link, a picture or the words.
    const outsider = await browser.newContext();
    for (const part of ['', '/playback', '/poster', '/captions']) expect((await outsider.request.get(`${baseURL}${block.src}${part}`)).status(), part).toBe(404);
    await outsider.close();

    viewer = await learner(f, browser, baseURL!);
    const lesson = await viewer.context.newPage(); await lesson.goto(`${baseURL}/o/media-${f.organizationId}/learn/${target.course}/lessons/${target.lesson}`);
    await expect(lesson.getByRole('button', { name: 'Finish lesson' })).toBeDisabled();
    await expect(lesson.getByText('unlocks when you’ve watched the video or read the transcript.')).toBeVisible();
    expect(provider.streamed).toEqual([]);
    const early = await viewer.context.request.post(`${baseURL}/api/lesson-progress`, { data: { lessonId: target.lesson, pageId: saved.pages[0].id } });
    expect(early.status()).toBe(409);
    // Pressing play then jumping to the end earns only the end.
    await playTo(lesson, 1);
    await lesson.locator('video').evaluate(v => { (v as HTMLVideoElement).currentTime = 11; });
    await expect.poll(() => lesson.locator('video').evaluate(v => (v as HTMLVideoElement).ended), { timeout: 15000 }).toBe(true);
    await expect(lesson.getByText(/of 0:12 watched/)).toBeVisible();
    await expect(lesson.getByRole('button', { name: 'Finish lesson' })).toBeDisabled();
    await lesson.reload();
    provider.failNextStream(); // An expired link is replaced without the learner noticing.
    await playTo(lesson, 4);
    await expect(lesson.locator('track')).toHaveAttribute('src', `${block.src}/captions`);
    await lesson.locator('video').evaluate(v => (v as HTMLVideoElement).pause());
    await expect(lesson.getByText(/of 0:12 watched. We’ll remember where you got to./)).toBeVisible();
    await lesson.reload();
    await expect(lesson.getByText(/of 0:12 watched. We’ll remember where you got to./)).toBeVisible();
    // The server drops out for the rest of the video; what they watched still counts.
    let refused = 0;
    await lesson.route('**/api/lesson-progress/video', async route => {
      if (route.request().postDataJSON().from !== route.request().postDataJSON().to && refused < 3) { refused += 1; await route.fulfill({ status: 503, json: { error: 'Unavailable.' } }); }
      else await route.continue();
    });
    await playTo(lesson, 11);
    await expect(lesson.getByText('You’ve finished this video.')).toBeVisible({ timeout: 25000 });
    expect(refused).toBe(3);
    await expect(lesson.getByRole('link', { name: 'Finish lesson' })).toBeVisible();
    await expect.poll(async () => (await viewer!.session.from('lesson_page_completions').select('page_id').eq('lesson_id', target.lesson)).data?.length).toBe(1);
    // This lesson has no quiz, so the way out is the course, not a missing page.
    await lesson.getByRole('link', { name: 'Finish lesson' }).click();
    await expect(lesson).toHaveURL(new RegExp(`/learn/${target.course}(\\?|$)`));
    await expect(lesson.getByRole('heading', { name: 'Media release course' }).first()).toBeVisible();
  } finally {
    await viewer?.remove();
    // Deleting the lesson then the video also removes the file at the provider.
    if (versionId) {
      for (const id of (await f.service.from('lessons').select('course_id').like('id', 'media-release-%')).data ?? []) await f.service.from('courses').delete().eq('id', id.course_id).eq('organization_id', f.organizationId!);
      const removed = await f.manage(versionId, 'delete'); expect(removed.ok(), await removed.text()).toBeTruthy();
      expect(provider.deleted.length).toBe(1);
    }
    await f.cleanup(); await provider.close();
  }
});

test('reading the transcript counts, failures say what to do, and lost events recover', async ({ browser, baseURL }) => {
  test.setTimeout(120000);
  const provider = await videoProvider(); const f = await mediaFixture(browser, baseURL!, true);
  let viewer: Awaited<ReturnType<typeof learner>> | null = null; const versions: string[] = [];
  const start = async () => {
    const response = await f.context.request.post(`${baseURL}/api/admin/media/videos`, { headers: { origin: baseURL! }, data: { fileName: 'Welcome.mp4', fileType: 'video/mp4', bytes: 5000, seconds: 12, rightsConfirmed: true } });
    const video = await response.json(); if (video.versionId) versions.push(video.versionId); return { status: response.status(), code: video.code as string, versionId: video.versionId as string, url: video.url as string, uploadId: String(video.uploadUrl).split('/').pop()! };
  };
  const status = async (id: string) => (await (await f.context.request.post(`${baseURL}/api/admin/media/videos/status`, { data: { versionIds: [id] } })).json()).videos[0];
  try {
    expect(await start()).toMatchObject({ status: 409, code: 'no_video_space' });
    await addHours(f);
    // No event ever arrives for this one; the editor's own check finds it.
    const good = await start();
    provider.prepare(good.uploadId, { tracks: [{ id: 'picture', type: 'video' }, { id: 'words', type: 'text', text_source: 'generated_vod', status: 'ready' }] });
    expect(await status(good.versionId)).toMatchObject({ status: 'ready', seconds: 12, captionsStatus: 'draft' });
    // A file that can't be read, and one far longer than the space held for it.
    const bad = await start(); provider.prepare(bad.uploadId, { status: 'errored' });
    expect(await status(bad.versionId)).toMatchObject({ status: 'failed', failureReason: 'unreadable' });
    const long = await start(); provider.prepare(long.uploadId, { duration: 9000 });
    expect(await status(long.versionId)).toMatchObject({ status: 'failed', failureReason: 'over_limit' });
    expect(provider.deleted.length).toBe(2);
    const stopped = await start();
    expect((await f.context.request.post(`${baseURL}/api/admin/media/videos/cancel`, { data: { versionId: stopped.versionId } })).ok()).toBeTruthy();
    expect(provider.uploads.get(stopped.uploadId)?.status).toBe('cancelled');

    const target = await f.lesson([{ block_type: 'video', payload: { src: good.url, hosted: true, title: 'Welcome', watching: 'required' } }]);
    viewer = await learner(f, browser, baseURL!);
    const lesson = await viewer.context.newPage(); await lesson.goto(`${baseURL}/lessons/${target.lesson}`);
    await lesson.getByText('Prefer to read? Open the transcript').click();
    await expect(lesson.getByText('Sit in a sircle. One person speaks at a time.')).toBeVisible();
    await lesson.getByRole('button', { name: 'I’ve read the transcript' }).click();
    await expect(lesson.getByRole('link', { name: 'Finish lesson' })).toBeVisible();
    // Revoked later: the lesson stays readable and holds nobody up.
    expect((await f.manage(good.versionId, 'revoke')).ok()).toBeTruthy();
    await lesson.reload();
    await expect(lesson.getByText('Video unavailable.')).toBeVisible();
    await expect(lesson.getByRole('link', { name: 'Finish lesson' })).toBeVisible();
  } finally {
    await viewer?.remove(); await f.service.from('courses').delete().eq('organization_id', f.organizationId!);
    for (const id of versions) { const removed = await f.manage(id, 'delete'); expect(removed.ok(), await removed.text()).toBeTruthy(); }
    await f.cleanup(); await provider.close();
  }
});
