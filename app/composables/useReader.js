import { hostOf } from '~/utils/format.js';
import { queueReadState } from '~/lib/local-db.js';

const PAGE_SIZE = 50;
const OPEN_MODE_KEY = 'fw:open-mode';

function initialState() {
  return {
    feeds: [],
    stats: { total: 0, unread: 0, favorites: 0, read_later: 0 },
    items: [],
    hasMore: false,
    total: 0,
    view: { kind: 'all', feedId: null },
    query: '',
    mode: 'hybrid',
    category: null,
    tag: null,
    tags: [],
    categories: [],
    index: {
      ready: false,
      total: 0,
      embedded: 0,
      pending: 0,
      model: '',
      error: null,
    },
    loading: false,
    refreshing: false,
    adding: false,
    error: null,
    toast: null,
    selectedId: null,
    openMode: 'internal',
  };
}

/**
 * Shared reader state. `key` separates the public landing page from the
 * authenticated reader so the two never fight over the same arrays.
 */
export function useReader(key = 'reader') {
  const state = useState(key, initialState);
  const publicMode = key === 'public';
  const { t, format } = useI18n();

  let toastTimer = null;
  const itemsRequest = useState(`${key}:itemsRequest`, () => 0);
  let indexTimer = null;

  function notify(message, type = 'info') {
    state.value.toast = { message, type };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      state.value.toast = null;
    }, 4200);
  }

  const viewTitle = computed(() => {
    if (state.value.view.kind === 'unread') return t('view.unread');
    if (state.value.view.kind === 'favorite') return t('view.favorites');
    if (state.value.view.kind === 'readlater') return t('view.readLater');
    if (state.value.tag) return `#${state.value.tag}`;
    if (state.value.view.kind === 'feed') {
      const feed = state.value.feeds.find(
        (entry) => entry.id === state.value.view.feedId
      );
      return feed?.title || t('view.feed');
    }
    return publicMode ? t('view.hackerNews') : t('view.allItems');
  });

  function filterFor(kind) {
    if (kind === 'unread') return 'unread';
    if (kind === 'favorite') return 'favorite';
    if (kind === 'readlater') return 'readlater';
    return 'all';
  }

  async function loadFeeds() {
    if (publicMode) return;
    const data = await $fetch('/api/feeds');
    state.value.feeds = data.feeds;
    state.value.stats = data.stats;
  }

  async function loadItems({ append = false } = {}) {
    itemsRequest.value += 1;
    const request = itemsRequest.value;
    state.value.loading = true;

    const offset = append
      ? state.value.view.kind === 'unread'
        ? state.value.items.filter((entry) => !entry.is_read).length
        : state.value.items.length
      : 0;
    const params = new URLSearchParams({
      limit: String(PAGE_SIZE),
      offset: String(offset),
    });

    if (publicMode) {
      if (state.value.query) params.set('q', state.value.query);
      if (state.value.category) params.set('category', state.value.category);
    } else {
      params.set('filter', filterFor(state.value.view.kind));
      if (state.value.view.kind === 'feed') {
        params.set('feed', String(state.value.view.feedId));
      }
      if (state.value.query) {
        params.set('q', state.value.query);
        params.set('mode', state.value.mode);
      }
      if (state.value.category) params.set('category', state.value.category);
      if (state.value.tag) params.set('tag', state.value.tag);
    }

    const endpoint = publicMode ? '/api/public/items' : '/api/items';

    try {
      const data = await $fetch(`${endpoint}?${params}`);
      if (request !== itemsRequest.value) return;
      if (append) {
        const seen = new Set(state.value.items.map((entry) => entry.id));
        const fresh = data.items.filter((entry) => !seen.has(entry.id));
        state.value.items = [...state.value.items, ...fresh];
      } else {
        state.value.items = data.items;
      }
      state.value.hasMore = data.hasMore;
      state.value.total = data.total;
      state.value.stats = data.stats;
      if (data.categories) state.value.categories = data.categories;
      state.value.error = null;
    } catch (error) {
      if (request === itemsRequest.value) {
        state.value.error = error?.data?.error ?? error.message;
      }
    } finally {
      if (request === itemsRequest.value) state.value.loading = false;
    }
  }

  function setView(kind, feedId = null) {
    state.value.view = { kind, feedId };
    state.value.tag = null;
    state.value.selectedId = null;
    state.value.items = [];
    state.value.hasMore = false;
    return loadItems();
  }

  function setQuery(query) {
    state.value.query = query;
    return loadItems();
  }

  function setMode(mode) {
    state.value.mode = mode;
    return state.value.query ? loadItems() : Promise.resolve();
  }

  function setCategory(category) {
    state.value.category =
      state.value.category === category ? null : category;
    return loadItems();
  }

  function setTag(tag) {
    state.value.tag = state.value.tag === tag ? null : tag;
    state.value.view = { kind: 'all', feedId: null };
    state.value.items = [];
    return loadItems();
  }

  async function loadTags() {
    if (publicMode) return;
    try {
      const data = await $fetch('/api/tags');
      state.value.tags = data.tags ?? [];
    } catch {
      /* tags are cosmetic */
    }
  }

  function loadOpenMode() {
    if (!import.meta.client) return;
    const stored = window.localStorage.getItem(OPEN_MODE_KEY);
    if (stored === 'internal' || stored === 'external') {
      state.value.openMode = stored;
    }
  }

  function setOpenMode(mode) {
    state.value.openMode = mode === 'external' ? 'external' : 'internal';
    if (import.meta.client) {
      window.localStorage.setItem(OPEN_MODE_KEY, state.value.openMode);
    }
  }

  function categoryLabel(id) {
    return state.value.categories.find((entry) => entry.id === id)?.label ?? id;
  }

  async function loadCategories() {
    try {
      const data = await $fetch('/api/categories');
      state.value.categories = data.categories;
    } catch {
      /* categories are cosmetic */
    }
  }

  async function loadIndexStatus() {
    const previous = state.value.index.pending;
    const data = await $fetch('/api/index-status');
    state.value.index = data;
    if (previous > 0 && data.pending === 0) {
      await loadCategories();
      await loadItems();
    }
    return data;
  }

  function startIndexPolling() {
    if (indexTimer) return;
    const tick = () => loadIndexStatus().catch(() => {});
    tick();
    indexTimer = setInterval(tick, 4000);
  }

  function stopIndexPolling() {
    clearInterval(indexTimer);
    indexTimer = null;
  }

  async function reindex() {
    try {
      const data = await $fetch('/api/reindex', { method: 'POST' });
      state.value.index = { ...state.value.index, ...data };
      notify(
        data.pending > 0
          ? t('toast.reindexing', { count: format.number(data.pending) })
          : t('toast.indexUpToDate')
      );
    } catch (error) {
      notify(error?.data?.error ?? error.message, 'error');
    }
  }

  function adjustFeedUnread(feedId, delta) {
    const feed = state.value.feeds.find((entry) => entry.id === feedId);
    if (feed) feed.unread_count = Math.max(0, feed.unread_count + delta);
  }

  async function toggleRead(item, value) {
    if (publicMode) return;
    const next = value ?? !item.is_read;
    const previous = item.is_read;
    if (previous === next) return;

    item.is_read = next;
    state.value.stats.unread += next ? -1 : 1;
    adjustFeedUnread(item.feed_id, next ? -1 : 1);

    try {
      const data = await $fetch(`/api/items/${item.id}`, {
        method: 'PATCH',
        body: { isRead: next },
      });
      state.value.stats = data.stats;
    } catch (error) {
      if (import.meta.client && !navigator.onLine) {
        queueReadState(item.id, next).catch(() => {});
        navigator.serviceWorker?.ready
          .then((registration) => registration.sync?.register('sync-read-state'))
          .catch(() => {});
        notify(t('toast.offlineSaved'));
        return;
      }
      item.is_read = previous;
      state.value.stats.unread += next ? 1 : -1;
      adjustFeedUnread(item.feed_id, next ? 1 : -1);
      notify(error?.data?.error ?? error.message, 'error');
    }
  }

  async function toggleFavorite(item) {
    if (publicMode) return;
    const next = !item.is_favorite;
    item.is_favorite = next;
    state.value.stats.favorites += next ? 1 : -1;

    try {
      const data = await $fetch(`/api/items/${item.id}`, {
        method: 'PATCH',
        body: { isFavorite: next },
      });
      state.value.stats = data.stats;
      notify(next ? t('toast.addedFavorite') : t('toast.removedFavorite'));
    } catch (error) {
      item.is_favorite = !next;
      state.value.stats.favorites += next ? -1 : 1;
      notify(error?.data?.error ?? error.message, 'error');
    }
  }

  async function toggleReadLater(item) {
    if (publicMode) return;
    const next = !item.is_read_later;
    item.is_read_later = next;
    state.value.stats.read_later = Math.max(
      0,
      (state.value.stats.read_later ?? 0) + (next ? 1 : -1)
    );
    try {
      const data = await $fetch(`/api/items/${item.id}`, {
        method: 'PATCH',
        body: { isReadLater: next },
      });
      state.value.stats = data.stats;
      notify(next ? t('toast.savedReadLater') : t('toast.removedReadLater'));
    } catch (error) {
      item.is_read_later = !next;
      state.value.stats.read_later = Math.max(
        0,
        (state.value.stats.read_later ?? 0) + (next ? -1 : 1)
      );
      notify(error?.data?.error ?? error.message, 'error');
    }
  }

  function openItem(item) {
    if (import.meta.client) {
      const target = item.resolved_link || item.link;
      if (state.value.openMode === 'internal') {
        navigateTo(`/item/${item.id}`);
      } else if (target) {
        window.open(target, '_blank', 'noopener,noreferrer');
      }
    }
    if (!publicMode && !item.is_read) toggleRead(item, true);
  }

  function readHere(item) {
    if (import.meta.client) navigateTo(`/item/${item.id}`);
    if (!publicMode && !item.is_read) toggleRead(item, true);
  }

  async function refreshAll() {
    if (publicMode || state.value.refreshing) return;
    state.value.refreshing = true;
    try {
      const data = await $fetch('/api/feeds/refresh', { method: 'POST' });
      state.value.feeds = data.feeds;
      state.value.stats = data.stats;
      const failed = data.results.filter((result) => result.error);
      const added = data.results.reduce(
        (sum, result) => sum + (result.inserted ?? 0),
        0
      );
      if (failed.length) {
        notify(
          t('toast.refreshedPartial', {
            ok: format.number(data.results.length - failed.length),
            total: format.number(data.results.length),
            added: format.number(added),
          }),
          'error'
        );
      } else if (added) {
        notify(
          t(added === 1 ? 'toast.fetchedOne' : 'toast.fetchedNew', {
            count: format.number(added),
          })
        );
      } else {
        notify(t('toast.upToDate'));
      }
      await loadItems();
    } catch (error) {
      notify(error?.data?.error ?? error.message, 'error');
    } finally {
      state.value.refreshing = false;
    }
  }

  async function refreshFeed(feed) {
    if (publicMode) return;
    try {
      const data = await $fetch(`/api/feeds/${feed.id}/refresh`, {
        method: 'POST',
      });
      state.value.feeds = data.feeds;
      state.value.stats = data.stats;
      if (data.result.error) {
        notify(data.result.error, 'error');
      } else if (data.result.inserted) {
        const count = data.result.inserted;
        notify(
          t(count === 1 ? 'toast.feedOneNewItem' : 'toast.feedNewItems', {
            feed: feed.title,
            count: format.number(count),
          })
        );
      } else {
        notify(t('toast.feedUpToDate', { feed: feed.title }));
      }
      await loadItems();
    } catch (error) {
      notify(error?.data?.error ?? error.message, 'error');
    }
  }

  async function setFeedInterval(feed, minutes) {
    if (publicMode) return;
    try {
      const data = await $fetch(`/api/feeds/${feed.id}`, {
        method: 'PATCH',
        body: { fetchIntervalMinutes: minutes },
      });
      state.value.feeds = data.feeds;
      state.value.stats = data.stats;
      notify(
        minutes === 0
          ? t('toast.pollingPaused', { feed: feed.title })
          : t('toast.pollingInterval', {
              feed: feed.title,
              interval: format.interval(minutes),
            })
      );
    } catch (error) {
      notify(error?.data?.error ?? error.message, 'error');
    }
  }

  async function setFeedNotify(feed, enabled) {
    if (publicMode) return;
    try {
      const data = await $fetch(`/api/feeds/${feed.id}`, {
        method: 'PATCH',
        body: { notify: enabled },
      });
      state.value.feeds = data.feeds;
      state.value.stats = data.stats;
      notify(
        enabled
          ? t('toast.pushOn', { feed: feed.title })
          : t('toast.pushOff', { feed: feed.title })
      );
    } catch (error) {
      notify(error?.data?.error ?? error.message, 'error');
    }
  }

  async function addFeed(rawUrl) {
    if (publicMode) return false;
    state.value.adding = true;
    try {
      const data = await $fetch('/api/feeds', {
        method: 'POST',
        body: { url: rawUrl },
      });
      state.value.feeds = data.feeds;
      state.value.stats = data.stats;

      if (data.discovered) {
        notify(
          t('toast.discovered', {
            host: hostOf(data.feed.url),
            title: data.feed.title || t('view.feed'),
          })
        );
      } else if (data.reused) {
        const itemCount =
          data.feeds.find((entry) => entry.id === data.feed.id)?.item_count ?? 0;
        notify(
          t('toast.sharedFeed', {
            title: data.feed.title || t('view.feed'),
            count: format.number(itemCount),
          })
        );
      } else if (data.inserted) {
        notify(
          t('toast.addedFeedItems', {
            title: data.feed.title || t('view.feed'),
            count: format.number(data.inserted),
          })
        );
      } else {
        notify(t('toast.addedFeed', { title: data.feed.title || t('view.feed') }));
      }

      await setView('feed', data.feed.id);
      return true;
    } catch (error) {
      notify(error?.data?.error ?? error.message, 'error');
      return false;
    } finally {
      state.value.adding = false;
    }
  }

  async function removeFeed(feed) {
    if (publicMode) return;
    try {
      const data = await $fetch(`/api/feeds/${feed.id}`, { method: 'DELETE' });
      state.value.feeds = data.feeds;
      state.value.stats = data.stats;
      notify(t('toast.unsubscribed', { feed: feed.title }));
      if (
        state.value.view.kind === 'feed' &&
        state.value.view.feedId === feed.id
      ) {
        await setView('all');
      } else {
        await loadItems();
      }
    } catch (error) {
      notify(error?.data?.error ?? error.message, 'error');
    }
  }

  async function importOpml(file) {
    if (publicMode) return null;
    const xml = await file.text();
    try {
      const data = await $fetch('/api/feeds/opml', {
        method: 'POST',
        headers: { 'content-type': 'text/xml' },
        body: xml,
      });
      state.value.feeds = data.feeds;
      state.value.stats = data.stats;
      const parts = [
        t(data.imported === 1 ? 'toast.importedOne' : 'toast.imported', {
          count: format.number(data.imported),
        }),
      ];
      if (data.reused) {
        parts.push(t('toast.importedKnown', { count: format.number(data.reused) }));
      }
      if (data.failed?.length) {
        parts.push(
          t('toast.importedFailed', { count: format.number(data.failed.length) })
        );
      }
      notify(parts.join(' · '), data.failed?.length ? 'error' : 'info');
      await loadItems();
      return data;
    } catch (error) {
      notify(error?.data?.error ?? error.message, 'error');
      return null;
    }
  }

  function exportOpml() {
    if (publicMode || !import.meta.client) return;
    window.location.href = '/api/feeds/opml';
  }

  async function markAllRead() {
    if (publicMode) return;
    try {
      const feedId =
        state.value.view.kind === 'feed' ? state.value.view.feedId : null;
      const data = await $fetch('/api/items/read-all', {
        method: 'POST',
        body: {
          feedId,
          filter:
            state.value.view.kind === 'favorite'
              ? 'favorite'
              : state.value.view.kind === 'readlater'
                ? 'readlater'
                : 'all',
          category: state.value.category,
          tag: state.value.tag,
        },
      });
      state.value.feeds = data.feeds;
      state.value.stats = data.stats;
      notify(
        data.changed
          ? t(data.changed === 1 ? 'toast.markedOneRead' : 'toast.markedRead', {
              count: format.number(data.changed),
            })
          : t('toast.nothingUnread')
      );
      await loadItems();
    } catch (error) {
      notify(error?.data?.error ?? error.message, 'error');
    }
  }

  /**
   * Everything above `item` in the current list becomes read. The API does the
   * authoritative update; the local list is patched in place so the row does
   * not jump while the user is looking at it.
   */
  async function markAboveRead(item) {
    if (publicMode || !item) return;
    const index = state.value.items.findIndex((entry) => entry.id === item.id);
    const above = index > 0 ? state.value.items.slice(0, index) : [];
    const unreadAbove = above.filter((entry) => !entry.is_read);

    try {
      const data = await $fetch('/api/items/read-above', {
        method: 'POST',
        body: { itemId: item.id },
      });
      state.value.feeds = data.feeds;
      state.value.stats = data.stats;

      if (state.value.view.kind === 'unread') {
        await loadItems();
      } else {
        for (const entry of above) entry.is_read = true;
      }

      notify(
        data.changed
          ? t(data.changed === 1 ? 'toast.markedOneAbove' : 'toast.markedAbove', {
              count: format.number(data.changed),
            })
          : unreadAbove.length
            ? t('toast.nothingAboveUnread')
            : t('toast.nothingAbove')
      );
    } catch (error) {
      notify(error?.data?.error ?? error.message, 'error');
    }
  }

  function resetState() {
    clearTimeout(toastTimer);
    stopIndexPolling();
    state.value = initialState();
  }

  return {
    state,
    publicMode,
    viewTitle,
    notify,
    resetState,
    loadFeeds,
    loadItems,
    setView,
    setQuery,
    setMode,
    setCategory,
    setTag,
    loadTags,
    loadOpenMode,
    setOpenMode,
    categoryLabel,
    loadCategories,
    loadIndexStatus,
    startIndexPolling,
    stopIndexPolling,
    reindex,
    toggleRead,
    toggleFavorite,
    toggleReadLater,
    openItem,
    readHere,
    refreshAll,
    refreshFeed,
    setFeedInterval,
    setFeedNotify,
    addFeed,
    removeFeed,
    importOpml,
    exportOpml,
    markAllRead,
    markAboveRead,
  };
}
