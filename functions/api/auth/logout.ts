import { endSession } from '../../_lib/account.ts';
import type { Env } from '../../_lib/env.ts';
import { json } from '../../_lib/util.ts';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => json({ ok: true }, 200, [await endSession(env, request)]);
