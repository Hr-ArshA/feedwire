import { requireUser } from '../../../../utils/auth.js';
import { addHighlight, assertItemReadable } from '../../../../utils/feeds.js';
import { clientKey, enforceRateLimit } from '../../../../utils/limits.js';

export default defineEventHandler(async (event) => {
  const user = await requireUser(event);
  const itemId = Number(getRouterParam(event, 'id'));
  if (!Number.isInteger(itemId) || itemId <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid item id', data: { error: 'Invalid item id' } });
  }
  await enforceRateLimit(event, 'highlights', 120, 300, clientKey(event, user));
  await assertItemReadable(itemId, user.id);
  const body = (await readBody(event)) ?? {};
  const highlight = await addHighlight(user.id, itemId, {
    quote: body.quote,
    note: body.note,
  });
  return { highlight };
});

