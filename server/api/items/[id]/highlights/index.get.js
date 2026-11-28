import { requireUser } from '../../../../utils/auth.js';
import { assertItemReadable, listHighlights } from '../../../../utils/feeds.js';

export default defineEventHandler(async (event) => {
  const user = await requireUser(event);
  const itemId = Number(getRouterParam(event, 'id'));
  if (!Number.isInteger(itemId) || itemId <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid item id', data: { error: 'Invalid item id' } });
  }
  await assertItemReadable(itemId, user.id);
  return { highlights: await listHighlights(user.id, itemId) };
});

