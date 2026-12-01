import { serveItem } from '../../../../_lib/content.ts';
import type { Env } from '../../../../_lib/env.ts';

export const onRequestGet: PagesFunction<Env> = ctx =>
  serveItem(ctx, String(ctx.params.slug), { kind: 'prompt', tool: String(ctx.params.tool) });
