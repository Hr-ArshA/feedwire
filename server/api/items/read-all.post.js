import { requireUser } from '../../utils/auth.js';
import { getStats, listUserFeeds, markAllRead } from '../../utils/feeds.js';

const FILTERS = new Set(['all', 'favorite', 'readlater']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default defineEventHandler(async (event) => {
  const user = await requireUser(event);
  const body = await readBody(event).catch(() => ({}));

  const rawFeedId = body?.feedId ?? null;
  if (rawFeedId && !UUID_RE.test(String(rawFeedId))) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid feed id',
      data: { error: 'Invalid feed id' },
    });
  }

  const changed = await markAllRead(user.id, {
    feedId: rawFeedId,
    filter: FILTERS.has(body?.filter) ? body.filter : 'all',
    category: typeof body?.category === 'string' && body.category ? body.category : null,
    tag: typeof body?.tag === 'string' && body.tag ? body.tag : null,
  });
  const [feeds, stats] = await Promise.all([
    listUserFeeds(user.id),
    getStats(user.id),
  ]);
  return { changed, feeds, stats };
});
