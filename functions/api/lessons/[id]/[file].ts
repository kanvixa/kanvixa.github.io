import { accessOf, getUser } from '../../../_lib/account.ts';
import type { Env } from '../../../_lib/env.ts';
import { fail } from '../../../_lib/util.ts';

// Paid lessons: video, captions and the written steps come from R2 and open with Lifetime only.
// Free lessons are public files (tools/build-public.mjs) and never reach this route.
const FILES: Record<string, string> = { 'video.mp4': 'video/mp4', 'captions.vtt': 'text/vtt; charset=utf-8', 'text.json': 'application/json; charset=utf-8' };
const ID = /^[a-z0-9][a-z0-9-]{1,60}$/;

export const onRequestGet: PagesFunction<Env> = async ctx => {
  const id = String(ctx.params.id), file = String(ctx.params.file);
  if (!ID.test(id) || !FILES[file]) return fail(404, 'not_found', 'Unknown lesson.');
  const user = await getUser(ctx);
  if (!user) return fail(401, 'signin', 'Sign in to open this lesson.');
  if (!(await accessOf(ctx.env, user)).all) return fail(403, 'lifetime_only', 'Lessons come with Lifetime.');

  // A video player asks for byte ranges to seek; R2 reads the Range header itself.
  const obj = await ctx.env.CONTENT.get(`lessons/${id}/${file}`, { range: ctx.request.headers });
  if (!obj) return fail(404, 'not_found', 'This lesson is not available yet.');
  const h = new Headers({ 'content-type': FILES[file], 'cache-control': 'private, no-store', 'accept-ranges': 'bytes' });
  const r = obj.range as { offset?: number; length?: number } | undefined;
  if (r && ctx.request.headers.has('range') && r.offset !== undefined) {
    const length = r.length ?? obj.size - r.offset;
    h.set('content-range', `bytes ${r.offset}-${r.offset + length - 1}/${obj.size}`);
    h.set('content-length', String(length));
    return new Response(obj.body, { status: 206, headers: h });
  }
  h.set('content-length', String(obj.size));
  return new Response(obj.body, { headers: h });
};
