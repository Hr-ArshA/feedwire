<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  Activity,
  ArrowLeft,
  Download,
  Eraser,
  ExternalLink,
  FileText,
  Gauge,
  Globe,
  Languages,
  Loader2,
  LogOut,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  TriangleAlert,
  UserCog,
  Users,
  Wrench,
} from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { hostOf } from '@/utils/format.js';
import { cn } from '@/lib/utils';

definePageMeta({ middleware: ['auth', 'admin'] });
useSeoMeta({ robots: 'noindex,nofollow' });

const { user } = useAuth();
const { t, format } = useI18n();
useHead(() => ({ title: `${t('admin.title')} · Feedwire` }));

const tab = ref('overview');
const overview = ref(null);
const users = ref([]);
const feeds = ref([]);
const content = ref([]);
const translations = ref([]);
const audit = ref([]);

const userQuery = ref('');
const feedQuery = ref('');
const contentQuery = ref('');
const translationQuery = ref('');

const loadingOverview = ref(true);
const loadingUsers = ref(true);
const loadingFeeds = ref(true);
const loadingContent = ref(true);
const loadingTranslations = ref(true);

const busyId = ref(null);
const busyTool = ref(null);
const notice = ref(null);
const newFeedUrl = ref('');
const addingFeed = ref(false);
const confirm = ref(null);
const confirmOpen = computed({
  get: () => Boolean(confirm.value),
  set: (value) => {
    if (!value) confirm.value = null;
  },
});

let noticeTimer = null;
let userTimer = null;
let feedTimer = null;
let contentTimer = null;
let translationTimer = null;
let pollTimer = null;

function notify(message, type = 'info') {
  notice.value = { message, type };
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice.value = null;
  }, 4400);
}

function errorMessage(error) {
  return error?.data?.error ?? error?.message ?? t('common.error');
}

function askConfirm({ title, description, confirmLabel, destructive = true, onConfirm }) {
  confirm.value = { title, description, confirmLabel, destructive, onConfirm };
}

function runConfirm() {
  const action = confirm.value?.onConfirm;
  confirm.value = null;
  action?.();
}

/* ------------------------------------------------------------------ load */

async function loadOverview() {
  try {
    overview.value = await $fetch('/api/admin/overview');
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    loadingOverview.value = false;
    schedulePoll();
  }
}

async function loadUsers() {
  loadingUsers.value = true;
  try {
    const data = await $fetch('/api/admin/users', {
      query: { q: userQuery.value.trim() },
    });
    users.value = data.users;
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    loadingUsers.value = false;
  }
}

async function loadFeeds({ silent = false } = {}) {
  if (!silent) loadingFeeds.value = true;
  try {
    const data = await $fetch('/api/admin/feeds', {
      query: { q: feedQuery.value.trim() },
    });
    feeds.value = data.feeds;
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    if (!silent) loadingFeeds.value = false;
  }
}

async function loadContent({ silent = false } = {}) {
  if (!silent) loadingContent.value = true;
  try {
    const data = await $fetch('/api/admin/content', {
      query: { q: contentQuery.value.trim() },
    });
    content.value = data.items;
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    if (!silent) loadingContent.value = false;
  }
}

async function loadTranslations() {
  loadingTranslations.value = true;
  try {
    const data = await $fetch('/api/admin/translations', {
      query: { q: translationQuery.value.trim() },
    });
    translations.value = data.translations;
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    loadingTranslations.value = false;
  }
}

async function loadAudit() {
  try {
    const data = await $fetch('/api/admin/audit', { query: { limit: 60 } });
    audit.value = data.entries;
  } catch {
    /* the audit panel is optional chrome */
  }
}

watch(userQuery, () => {
  clearTimeout(userTimer);
  userTimer = setTimeout(loadUsers, 250);
});

watch(feedQuery, () => {
  clearTimeout(feedTimer);
  feedTimer = setTimeout(() => loadFeeds(), 250);
});

watch(contentQuery, () => {
  clearTimeout(contentTimer);
  contentTimer = setTimeout(() => loadContent(), 250);
});

watch(translationQuery, () => {
  clearTimeout(translationTimer);
  translationTimer = setTimeout(() => loadTranslations(), 250);
});
watch(tab, (value) => {
  if (value === 'content' && loadingContent.value) loadContent();
  if (value === 'system') loadAudit();
});

/** While a background job runs the dashboard keeps its counters fresh. */
function schedulePoll() {
  clearTimeout(pollTimer);
  const jobs = overview.value?.jobs;
  if (!jobs) return;
  const running = Object.values(jobs).some((job) => job.running);
  if (!running) return;
  pollTimer = setTimeout(async () => {
    await Promise.all([
      loadOverview(),
      loadFeeds({ silent: true }),
      loadContent({ silent: true }),
    ]);
  }, 2500);
}

/* --------------------------------------------------------------- actions */

function runMaintenance(action, { confirm: confirmMessage, only } = {}) {
  if (confirmMessage) {
    askConfirm({
      title: t('settings.confirmTitle'),
      description: confirmMessage,
      confirmLabel: t(`admin.action.${action}`),
      destructive: ['reindex', 'clear-cache'].includes(action),
      onConfirm: () => performMaintenance(action, { only }),
    });
    return;
  }
  performMaintenance(action, { only });
}

async function performMaintenance(action, { only } = {}) {
  busyTool.value = action;
  try {
    const data = await $fetch('/api/admin/maintenance', {
      method: 'POST',
      body: { action, only },
    });
    notify(describeMaintenance(action, data.result));
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    busyTool.value = null;
    await Promise.all([loadOverview(), loadFeeds(), loadContent()]);
  }
}

function describeMaintenance(action, result) {
  switch (action) {
    case 'reindex':
      return t('admin.toast.reindexed');
    case 'reclassify':
      if (result?.started === false) return t('admin.toast.reclassifyRunning');
      return t('admin.toast.reclassifying', {
        count: format.number(result?.queued ?? 0),
      });
    case 'repair-links':
      return t('admin.toast.repaired', {
        repaired: format.number(result?.repaired ?? 0),
        cleared: format.number(result?.cleared ?? 0),
      });
    case 'clear-cache':
      return result?.ok
        ? t('admin.toast.cacheFlushed', { count: format.number(result.keys) })
        : t('admin.toast.redisDown');
    case 'refresh-feeds':
      if (result?.started === false) return t('admin.toast.refreshRunning');
      return result?.queued
        ? t('admin.toast.refreshing', { count: format.number(result.queued) })
        : t('admin.toast.noRefresh');
    case 'retry-content':
      if (result?.started === false) return t('admin.toast.retryRunning');
      return result?.queued
        ? t('admin.toast.redownloading', { count: format.number(result.queued) })
        : t('admin.toast.nothingRetry');
    case 'prune-sessions':
      return t('admin.toast.pruned');
    default:
      return t('admin.toast.done');
  }
}

async function runScheduler(action) {
  busyTool.value = `scheduler:${action}`;
  try {
    const data = await $fetch('/api/admin/scheduler', {
      method: 'POST',
      body: { action },
    });
    if (action === 'run') {
      notify(
        data.refreshed
          ? t('admin.toast.schedulerRefreshed', {
              count: format.number(data.refreshed),
            })
          : t('admin.toast.schedulerIdle')
      );
    } else {
      notify(action === 'resume' ? t('admin.toast.resumed') : t('admin.toast.paused'));
    }
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    busyTool.value = null;
    await loadOverview();
  }
}

async function toggleRole(entry) {
  const next = entry.role === 'admin' ? 'user' : 'admin';
  busyId.value = entry.id;
  try {
    await $fetch(`/api/admin/users/${entry.id}`, {
      method: 'PATCH',
      body: { role: next },
    });
    notify(
      next === 'admin'
        ? t('admin.toast.nowAdmin', { email: entry.email })
        : t('admin.toast.nowReader', { email: entry.email })
    );
    await Promise.all([loadUsers(), loadOverview(), loadAudit()]);
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    busyId.value = null;
  }
}

function removeUser(entry) {
  askConfirm({
    title: t('settings.confirmTitle'),
    description: t('admin.confirmDeleteUser', { email: entry.email }),
    confirmLabel: t('admin.deleteAccount'),
    destructive: true,
    onConfirm: () => performRemoveUser(entry),
  });
}

async function performRemoveUser(entry) {
  busyId.value = entry.id;
  try {
    await $fetch(`/api/admin/users/${entry.id}`, { method: 'DELETE' });
    notify(t('admin.toast.deletedUser', { email: entry.email }));
    await Promise.all([loadUsers(), loadOverview(), loadAudit()]);
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    busyId.value = null;
  }
}

function revokeSessions(entry) {
  askConfirm({
    title: t('settings.confirmTitle'),
    description: t('admin.confirmSignOutUser', { email: entry.email }),
    confirmLabel: t('admin.signOutEverywhere'),
    destructive: false,
    onConfirm: () => performRevokeSessions(entry),
  });
}

async function performRevokeSessions(entry) {
  busyId.value = entry.id;
  try {
    const data = await $fetch(`/api/admin/users/${entry.id}/sessions`, {
      method: 'DELETE',
    });
    notify(
      t('admin.toast.signedOut', {
        count: format.number(data.revoked),
        email: entry.email,
      })
    );
    await Promise.all([loadUsers(), loadOverview(), loadAudit()]);
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    busyId.value = null;
  }
}

async function refreshFeed(feed) {
  busyId.value = feed.id;
  try {
    const data = await $fetch(`/api/admin/feeds/${feed.id}/refresh`, {
      method: 'POST',
    });
    if (data.result?.error) {
      notify(data.result.error, 'error');
    } else {
      notify(
        data.result?.inserted
          ? t('admin.toast.feedItems', {
              name: feed.title || hostOf(feed.url),
              count: format.number(data.result.inserted),
            })
          : t('admin.toast.feedUpToDate', {
              name: feed.title || hostOf(feed.url),
            })
      );
    }
    await Promise.all([loadFeeds(), loadOverview()]);
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    busyId.value = null;
  }
}

async function toggleFeedVisibility(feed) {
  busyId.value = feed.id;
  try {
    await $fetch(`/api/admin/feeds/${feed.id}`, {
      method: 'PATCH',
      body: { is_public: !feed.is_public },
    });
    const name = feed.title || hostOf(feed.url);
    notify(
      feed.is_public
        ? t('admin.toast.noLongerPublic', { name })
        : t('admin.toast.nowPublic', { name })
    );
    await Promise.all([loadFeeds(), loadOverview(), loadAudit()]);
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    busyId.value = null;
  }
}

function removeFeed(feed) {
  askConfirm({
    title: t('settings.confirmTitle'),
    description: t('admin.confirmDeleteFeed', {
      name: feed.title || hostOf(feed.url),
      count: format.number(feed.item_count),
    }),
    confirmLabel: t('admin.deleteFeed'),
    destructive: true,
    onConfirm: () => performRemoveFeed(feed),
  });
}

async function performRemoveFeed(feed) {
  busyId.value = feed.id;
  try {
    await $fetch(`/api/admin/feeds/${feed.id}`, { method: 'DELETE' });
    notify(t('admin.toast.feedDeleted'));
    await Promise.all([loadFeeds(), loadOverview(), loadAudit()]);
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    busyId.value = null;
  }
}

async function addFeed() {
  const url = newFeedUrl.value.trim();
  if (!url) return;
  addingFeed.value = true;
  try {
    const data = await $fetch('/api/admin/feeds', {
      method: 'POST',
      body: { url },
    });
    const name = data.feed?.title || hostOf(data.feed?.url || url);
    if (!data.created) {
      notify(t('admin.toast.alreadyShared', { name }));
    } else if (data.result?.error) {
      notify(
        t('admin.toast.addedFetchFailed', { name, error: data.result.error }),
        'error'
      );
    } else if (data.result?.inserted) {
      notify(
        t('admin.toast.feedAddedStories', {
          name,
          count: format.number(data.result.inserted),
        })
      );
    } else {
      notify(t('admin.toast.feedAdded', { name }));
    }
    newFeedUrl.value = '';
    await Promise.all([loadFeeds(), loadOverview(), loadAudit()]);
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    addingFeed.value = false;
  }
}

async function retryItem(entry) {
  busyId.value = entry.id;
  try {
    const data = await $fetch(`/api/admin/content/${entry.id}/retry`, {
      method: 'POST',
    });
    if (data.result?.error) notify(data.result.error, 'error');
    else if (data.result?.partial) notify(t('admin.toast.summaryOnly'), 'info');
    else notify(t('admin.toast.articleDownloaded'));
    await Promise.all([loadContent(), loadOverview(), loadAudit()]);
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    busyId.value = null;
  }
}

async function deleteTranslation(entry) {
  busyId.value = `t:${entry.itemId}:${entry.lang}`;
  try {
    await $fetch('/api/admin/translations', {
      method: 'DELETE',
      body: { itemId: entry.itemId, lang: entry.lang },
    });
    notify(t('admin.toast.translationDropped'));
    await Promise.all([loadTranslations(), loadOverview(), loadAudit()]);
  } catch (error) {
    notify(errorMessage(error), 'error');
  } finally {
    busyId.value = null;
  }
}

/* -------------------------------------------------------------- helpers */

function formatUptime(seconds) {
  if (!seconds && seconds !== 0) return '—';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days) return `${format.number(days)}d ${format.number(hours)}h`;
  if (hours) return `${format.number(hours)}h ${format.number(minutes)}m`;
  return `${format.number(minutes)}m`;
}

function formatBytes(bytes) {
  if (bytes === null || bytes === undefined) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = Number(bytes);
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${format.number(value.toFixed(unit === 0 ? 0 : 1))} ${units[unit]}`;
}

const ACTION_KEYS = {
  reindex: 'admin.action.reindex',
  reclassify: 'admin.action.reclassify',
  'repair-links': 'admin.action.repair-links',
  'clear-cache': 'admin.action.clear-cache',
  'refresh-feeds': 'admin.action.refresh-feeds',
  'retry-content': 'admin.action.retry-content',
  'prune-sessions': 'admin.action.prune-sessions',
  'scheduler:run': 'admin.action.scheduler:run',
  'scheduler:pause': 'admin.action.scheduler:pause',
  'scheduler:resume': 'admin.action.scheduler:resume',
};

function actionLabel(action) {
  const value = String(action ?? '');
  const key = ACTION_KEYS[value] ?? ACTION_KEYS[value.replace(/^maintenance:/, '')];
  return key ? t(key) : value.replace(/[:-]/g, ' ');
}

function formatDate(value) {
  return format.date(value) || '—';
}

function formatDateTime(value) {
  return format.dateTime(value) || '—';
}

function formatDay(value) {
  return value ? format.day(`${value}T12:00:00`) || '—' : '—';
}

const indexPercent = computed(() => {
  const index = overview.value?.index;
  if (!index?.total) return 100;
  return Math.round((index.embedded / index.total) * 100);
});

const bodyPercent = computed(() => {
  const index = overview.value?.index;
  if (!index?.contentTotal) return 100;
  return Math.round((index.contentEmbedded / index.contentTotal) * 100);
});

const stats = computed(() => {
  const counts = overview.value?.counts;
  if (!counts) return [];
  return [
    {
      label: t('admin.stat.users'),
      value: counts.users,
      hint: t('admin.stat.admins', { count: format.number(counts.admins) }),
    },
    {
      label: t('admin.stat.feeds'),
      value: counts.feeds,
      hint: t('admin.stat.publicFeeds', {
        count: format.number(counts.public_feeds),
      }),
    },
    {
      label: t('admin.stat.subscriptions'),
      value: counts.subscriptions,
      hint: t('admin.stat.userFeed'),
    },
    {
      label: t('admin.stat.stories'),
      value: counts.items,
      hint: t('admin.stat.readHere', {
        count: format.number(counts.items_with_content),
      }),
    },
    {
      label: t('admin.stat.read'),
      value: counts.reads,
      hint: t('admin.stat.favourites', { count: format.number(counts.favorites) }),
    },
    {
      label: t('admin.stat.translations'),
      value: counts.translations,
      hint: t('admin.stat.sharedRows'),
    },
    {
      label: t('admin.stat.sessions'),
      value: counts.sessions,
      hint: t('admin.stat.sessionUsers', {
        accounts: format.number(counts.session_users),
        expired: format.number(counts.expired_sessions),
      }),
    },
    {
      label: t('admin.stat.feedErrors'),
      value: counts.failing_feeds,
      hint: t('admin.stat.neverFetched', {
        count: format.number(counts.never_fetched),
      }),
    },
  ];
});

const activeJobs = computed(() => {
  const jobs = overview.value?.jobs;
  if (!jobs) return [];
  return Object.entries(jobs)
    .filter(([, job]) => job.running)
    .map(([name, job]) => ({ name, ...job }));
});

const system = computed(() => overview.value?.system ?? null);

onMounted(() => {
  loadOverview();
  loadUsers();
  loadFeeds();
  loadContent();
  loadTranslations();
  loadAudit();
});

onBeforeUnmount(() => {
  clearTimeout(noticeTimer);
  clearTimeout(userTimer);
  clearTimeout(feedTimer);
  clearTimeout(contentTimer);
  clearTimeout(translationTimer);
  clearTimeout(pollTimer);
});
</script>

<template>
  <div class="mx-auto max-w-[1200px] px-4 py-6 pb-24 sm:px-6 sm:py-8 lg:pb-8">
    <header class="mb-6 flex flex-wrap items-start justify-between gap-3 border-b pb-5">
      <div class="min-w-0">
        <p class="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
          <ShieldCheck class="size-4 text-primary" aria-hidden="true" />
          {{ t('admin.operatorArea') }}
        </p>
        <h1 class="mt-2 font-display text-3xl leading-tight font-medium">
          {{ t('admin.title') }}
        </h1>
        <p class="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {{ t('admin.subtitle') }}
        </p>
      </div>
      <Button variant="outline" size="sm" as-child>
        <NuxtLink to="/reader">
          <ArrowLeft class="rtl:rotate-180" />
          {{ t('admin.back') }}
        </NuxtLink>
      </Button>
    </header>

    <div
      v-if="activeJobs.length"
      class="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border bg-card px-4 py-3 text-sm"
    >
      <Loader2 class="size-4 animate-spin text-primary" aria-hidden="true" />
      <span
        v-for="job in activeJobs"
        :key="job.name"
        class="text-muted-foreground tabular-nums"
      >
        <span class="font-medium text-foreground">{{ actionLabel(job.name) }}</span>
        {{
          job.failed
            ? t('admin.activeJobFailed', {
                done: format.number(job.done),
                total: format.number(job.total),
                failed: format.number(job.failed),
              })
            : t('admin.activeJob', {
                done: format.number(job.done),
                total: format.number(job.total),
              })
        }}
      </span>
    </div>

    <Tabs v-model="tab" default-value="overview">
      <TabsList class="mb-5 h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
        <TabsTrigger value="overview">{{ t('admin.tabs.overview') }}</TabsTrigger>
        <TabsTrigger value="users">{{ t('admin.tabs.users') }}</TabsTrigger>
        <TabsTrigger value="feeds">{{ t('admin.tabs.feeds') }}</TabsTrigger>
        <TabsTrigger value="content">{{ t('admin.tabs.content') }}</TabsTrigger>
        <TabsTrigger value="system">{{ t('admin.tabs.system') }}</TabsTrigger>
      </TabsList>

      <TabsContent value="overview" class="space-y-4">
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div
            v-for="stat in stats"
            :key="stat.label"
            class="rounded-xl border bg-card p-4"
          >
            <p class="text-[13px] text-muted-foreground">{{ stat.label }}</p>
            <p class="mt-1 font-display text-2xl leading-none font-medium tabular-nums">
              {{ stat.value !== null && stat.value !== undefined ? format.number(stat.value) : '—' }}
            </p>
            <p class="mt-1.5 text-xs text-muted-foreground">{{ stat.hint }}</p>
          </div>
          <div
            v-if="loadingOverview"
            class="col-span-2 flex items-center gap-2 text-sm text-muted-foreground sm:col-span-4"
          >
            <Loader2 class="size-4 animate-spin" aria-hidden="true" />
            {{ t('admin.loadingTotals') }}
          </div>
        </div>

        <div class="grid gap-4 lg:grid-cols-2">
          <section class="rounded-xl border bg-card p-4 sm:p-5">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 class="font-display text-lg leading-snug font-medium">
                  {{ t('admin.pipeline') }}
                </h2>
                <p class="mt-0.5 text-[13px] text-muted-foreground">
                  {{ overview?.index?.model || t('admin.modelLoading') }} ·
                  {{ t('admin.vectors') }}
                </p>
              </div>
              <span class="text-sm font-medium text-primary tabular-nums">
                {{ format.number(indexPercent) }}%
              </span>
            </div>
            <dl class="mt-4 grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt class="text-[13px] text-muted-foreground">{{ t('admin.headlines') }}</dt>
                <dd class="mt-0.5 tabular-nums">
                  <span class="font-medium">{{ format.number(overview?.index?.embedded ?? 0) }}</span>
                  / {{ format.number(overview?.index?.total ?? 0) }}
                  <span class="block text-xs text-muted-foreground">
                    {{
                      t('admin.pendingCount', {
                        count: format.number(overview?.index?.pending ?? 0),
                      })
                    }}
                  </span>
                </dd>
              </div>
              <div>
                <dt class="text-[13px] text-muted-foreground">
                  {{ t('admin.fullArticles', { percent: format.number(bodyPercent) }) }}
                </dt>
                <dd class="mt-0.5 tabular-nums">
                  <span class="font-medium">{{ format.number(overview?.index?.contentEmbedded ?? 0) }}</span>
                  / {{ format.number(overview?.index?.contentTotal ?? 0) }}
                  <span class="block text-xs text-muted-foreground">
                    {{
                      t('admin.pendingCount', {
                        count: format.number(overview?.index?.contentPending ?? 0),
                      })
                    }}
                  </span>
                </dd>
              </div>
            </dl>
            <p v-if="overview?.index?.error" class="mt-2 text-[13px] text-destructive" role="alert">
              {{ overview.index.error }}
            </p>
            <div class="mt-4 flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                :disabled="busyTool === 'reclassify'"
                @click="runMaintenance('reclassify')"
              >
                <Tag :class="cn(busyTool === 'reclassify' && 'animate-spin')" />
                {{ t('admin.reclassify') }}
              </Button>
              <Button
                variant="outline"
                size="sm"
                :disabled="busyTool === 'reindex'"
                @click="runMaintenance('reindex', { confirm: t('admin.reindexConfirm') })"
              >
                <RotateCcw :class="cn(busyTool === 'reindex' && 'animate-spin')" />
                {{ t('admin.reindex') }}
              </Button>
            </div>
          </section>

          <section class="rounded-xl border bg-card p-4 sm:p-5">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 class="font-display text-lg leading-snug font-medium">
                  {{ t('admin.scheduler') }}
                </h2>
                <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                  {{ t('admin.schedulerHint') }}
                </p>
              </div>
              <span class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <span
                  :class="cn(
                    'size-1.5 rounded-full',
                    overview?.scheduler?.enabled ? 'bg-primary' : 'bg-muted-foreground/40'
                  )"
                  aria-hidden="true"
                />
                {{ overview?.scheduler?.enabled ? t('admin.running') : t('admin.paused') }}
              </span>
            </div>
            <p class="mt-3 text-sm text-muted-foreground">
              {{ t('admin.lastPass') }}
              <span class="text-foreground">
                {{
                  overview?.scheduler?.lastRunAt
                    ? formatDateTime(overview.scheduler.lastRunAt)
                    : t('admin.notYet')
                }}
              </span>
              ·
              <span class="tabular-nums">
                {{
                  t('admin.feedsCount', {
                    count: format.number(overview?.scheduler?.lastRefreshed ?? 0),
                  })
                }}
              </span>
            </p>
            <p v-if="overview?.scheduler?.lastError" class="mt-1 text-[13px] text-destructive" role="alert">
              {{ overview.scheduler.lastError }}
            </p>
            <div class="mt-4 flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                :disabled="busyTool === 'scheduler:run'"
                @click="runScheduler('run')"
              >
                <Play :class="cn(busyTool === 'scheduler:run' && 'animate-spin')" />
                {{ t('admin.runPass') }}
              </Button>
              <Button
                variant="outline"
                size="sm"
                :disabled="busyTool?.startsWith('scheduler:')"
                @click="runScheduler(overview?.scheduler?.enabled ? 'pause' : 'resume')"
              >
                <Pause v-if="overview?.scheduler?.enabled" />
                <Play v-else />
                {{
                  overview?.scheduler?.enabled
                    ? t('admin.pausePolling')
                    : t('admin.resumePolling')
                }}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                :disabled="busyTool === 'prune-sessions'"
                @click="runMaintenance('prune-sessions')"
              >
                <Eraser />
                {{ t('admin.pruneSessions') }}
              </Button>
            </div>
          </section>
        </div>

        <div class="grid gap-4 lg:grid-cols-2">
          <section class="rounded-xl border bg-card p-4 sm:p-5">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 class="font-display text-lg leading-snug font-medium">
                  {{ t('admin.articleLibrary') }}
                </h2>
                <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                  {{ t('admin.articleLibraryHint') }}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                :disabled="busyTool === 'retry-content'"
                @click="runMaintenance('retry-content')"
              >
                <RefreshCw :class="cn(busyTool === 'retry-content' && 'animate-spin')" />
                {{ t('admin.retryFailures') }}
              </Button>
            </div>
            <dl class="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <dt class="text-[13px] text-muted-foreground">{{ t('admin.full') }}</dt>
                <dd class="mt-0.5 font-medium tabular-nums">
                  {{ format.number(overview?.content?.full ?? 0) }}
                </dd>
              </div>
              <div>
                <dt class="text-[13px] text-muted-foreground">{{ t('admin.previewOnly') }}</dt>
                <dd class="mt-0.5 font-medium tabular-nums">
                  {{ format.number(overview?.content?.partial ?? 0) }}
                </dd>
              </div>
              <div>
                <dt class="text-[13px] text-muted-foreground">{{ t('admin.failed') }}</dt>
                <dd class="mt-0.5 font-medium tabular-nums">
                  {{ format.number(overview?.content?.failed ?? 0) }}
                </dd>
              </div>
              <div>
                <dt class="text-[13px] text-muted-foreground">{{ t('admin.blocked') }}</dt>
                <dd class="mt-0.5 font-medium tabular-nums">
                  {{ format.number(overview?.content?.blocked ?? 0) }}
                </dd>
              </div>
            </dl>
            <div class="mt-4 flex flex-wrap items-center gap-2 border-t pt-3 text-xs">
              <TriangleAlert class="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span class="text-muted-foreground">
                {{ t('admin.brokenLinks') }}
                <span class="text-foreground tabular-nums">
                  {{ format.number(overview?.brokenLinks?.wrapped ?? 0) }}
                </span>
                · {{ t('admin.noticePages') }}
                <span class="text-foreground tabular-nums">
                  {{ format.number(overview?.brokenLinks?.notices ?? 0) }}
                </span>
              </span>
              <Button
                variant="ghost"
                size="sm"
                class="ms-auto"
                :disabled="busyTool === 'repair-links'"
                @click="runMaintenance('repair-links')"
              >
                <Wrench :class="cn(busyTool === 'repair-links' && 'animate-spin')" />
                {{ t('admin.repairLinks') }}
              </Button>
            </div>
          </section>

          <section class="rounded-xl border bg-card">
            <div class="flex items-center justify-between border-b px-4 py-3.5">
              <h2 class="flex items-center gap-2 font-display text-lg leading-snug font-medium">
                <Activity class="size-4 text-muted-foreground" aria-hidden="true" />
                {{ t('admin.last7') }}
              </h2>
            </div>
            <ul class="divide-y">
              <li
                v-for="day in overview?.activity ?? []"
                :key="day.day"
                class="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm"
              >
                <span class="min-w-24 flex-1 text-muted-foreground">{{ formatDay(day.day) }}</span>
                <span class="text-xs text-foreground tabular-nums">
                  {{ t('admin.storiesCount', { count: format.number(day.items) }) }}
                </span>
                <span class="text-xs text-muted-foreground tabular-nums">
                  {{
                    t('admin.accountsTranslations', {
                      accounts: format.number(day.accounts),
                      translations: format.number(day.translations),
                    })
                  }}
                </span>
              </li>
              <li
                v-if="!overview?.activity?.length"
                class="px-4 py-6 text-center text-sm text-muted-foreground"
              >
                {{ t('admin.noActivity') }}
              </li>
            </ul>
          </section>
        </div>

        <div class="grid gap-4 lg:grid-cols-2">
          <section class="rounded-xl border bg-card">
            <div class="border-b px-4 py-3.5">
              <h2 class="flex items-center gap-2 font-display text-lg leading-snug font-medium">
                <Users class="size-4 text-muted-foreground" aria-hidden="true" />
                {{ t('admin.newestAccounts') }}
              </h2>
            </div>
            <ul class="divide-y">
              <li
                v-for="entry in overview?.recentUsers ?? []"
                :key="entry.id"
                class="flex items-center gap-2 px-4 py-2.5"
              >
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-medium">
                    {{ entry.displayName || entry.email }}
                  </p>
                  <p class="truncate text-xs text-muted-foreground">{{ entry.email }}</p>
                </div>
                <span v-if="entry.role === 'admin'" class="text-xs text-muted-foreground">
                  {{ t('admin.adminRole') }}
                </span>
                <span class="shrink-0 text-xs text-muted-foreground">
                  {{ formatDate(entry.createdAt) }}
                </span>
              </li>
              <li
                v-if="!overview?.recentUsers?.length"
                class="px-4 py-6 text-center text-sm text-muted-foreground"
              >
                {{ t('admin.noAccounts') }}
              </li>
            </ul>
          </section>

          <section class="rounded-xl border bg-card">
            <div class="flex items-center justify-between gap-2 border-b px-4 py-3.5">
              <h2 class="flex items-center gap-2 font-display text-lg leading-snug font-medium">
                <TriangleAlert class="size-4 text-destructive" aria-hidden="true" />
                {{ t('admin.feedsWithErrors') }}
              </h2>
              <Button
                variant="outline"
                size="sm"
                :disabled="busyTool === 'refresh-feeds'"
                @click="runMaintenance('refresh-feeds', { only: 'failing' })"
              >
                <RefreshCw :class="cn(busyTool === 'refresh-feeds' && 'animate-spin')" />
                {{ t('admin.retryAll') }}
              </Button>
            </div>
            <ul class="divide-y">
              <li
                v-for="feed in overview?.failingFeeds ?? []"
                :key="feed.id"
                class="flex items-start gap-2 px-4 py-2.5"
              >
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-medium">
                    {{ feed.title || hostOf(feed.url) }}
                  </p>
                  <p class="truncate text-xs text-destructive">{{ feed.last_error }}</p>
                  <p class="text-xs text-muted-foreground">
                    {{
                      t('admin.subscribersLastTry', {
                        count: format.number(feed.subscriber_count),
                        time: formatDateTime(feed.last_attempt_at || feed.last_fetched_at),
                      })
                    }}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  :disabled="busyId === feed.id"
                  :aria-label="t('settings.refreshFeedAria')"
                  @click="refreshFeed(feed)"
                >
                  <RefreshCw :class="cn(busyId === feed.id && 'animate-spin')" />
                </Button>
              </li>
              <li
                v-if="!overview?.failingFeeds?.length"
                class="px-4 py-6 text-center text-sm text-muted-foreground"
              >
                {{ t('admin.everyFeedClean') }}
              </li>
            </ul>
          </section>
        </div>

        <section class="rounded-xl border bg-card">
          <div class="flex items-center justify-between gap-2 border-b px-4 py-3.5">
            <h2 class="flex items-center gap-2 font-display text-lg leading-snug font-medium">
              <Gauge class="size-4 text-muted-foreground" aria-hidden="true" />
              {{ t('admin.recentActivity') }}
            </h2>
            <Button variant="ghost" size="sm" @click="tab = 'system'">
              {{ t('admin.fullLog') }}
            </Button>
          </div>
          <ul class="divide-y">
            <li
              v-for="entry in overview?.audit ?? []"
              :key="entry.id"
              class="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2.5 text-sm"
            >
              <span class="font-medium">{{ actionLabel(entry.action) }}</span>
              <span class="text-xs text-muted-foreground">{{ entry.actor }}</span>
              <span v-if="entry.target" class="truncate text-xs text-muted-foreground">
                {{ entry.target }}
              </span>
              <span class="ms-auto shrink-0 text-xs text-muted-foreground">
                {{ formatDateTime(entry.createdAt) }}
              </span>
            </li>
            <li
              v-if="!overview?.audit?.length"
              class="px-4 py-6 text-center text-sm text-muted-foreground"
            >
              {{ t('admin.nothingRecorded') }}
            </li>
          </ul>
        </section>
      </TabsContent>

      <TabsContent value="users" class="space-y-4">
        <div class="relative flex items-center">
          <Search
            class="pointer-events-none absolute start-3 size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            v-model="userQuery"
            type="search"
            :placeholder="t('admin.searchAccountsPlaceholder')"
            :aria-label="t('admin.searchAccountsAria')"
            class="ps-9"
          />
        </div>

        <section class="rounded-xl border bg-card">
          <div class="flex items-center justify-between gap-2 border-b px-4 py-3.5">
            <h2 class="text-sm font-medium">{{ t('admin.accounts') }}</h2>
            <span class="text-xs text-muted-foreground tabular-nums">
              {{ format.number(users.length) }}
            </span>
          </div>
          <ul class="divide-y">
            <li
              v-for="entry in users"
              :key="entry.id"
              class="flex flex-wrap items-center gap-3 px-4 py-3"
            >
              <div class="min-w-0 flex-1 basis-48">
                <p class="flex flex-wrap items-center gap-2 text-sm font-medium">
                  <span class="truncate">{{ entry.displayName || entry.email }}</span>
                  <span class="text-xs font-normal text-muted-foreground">
                    {{ t(entry.role === 'admin' ? 'settings.roleAdmin' : 'settings.roleUser') }}
                  </span>
                  <span v-if="entry.id === user?.id" class="text-xs font-normal text-muted-foreground">
                    {{ t('admin.you') }}
                  </span>
                </p>
                <p class="truncate text-xs text-muted-foreground">
                  {{ entry.email }} ·
                  {{ t('admin.joined', { date: formatDate(entry.createdAt) }) }}
                </p>
                <p v-if="entry.lastSessionAt" class="text-xs text-muted-foreground">
                  {{ t('admin.lastSignIn', { time: formatDateTime(entry.lastSessionAt) }) }}
                </p>
              </div>

              <dl class="flex items-center gap-4 text-xs text-muted-foreground">
                <div>
                  <dt>{{ t('admin.feeds') }}</dt>
                  <dd class="mt-0.5 text-sm text-foreground tabular-nums">
                    {{ format.number(entry.feedCount) }}
                  </dd>
                </div>
                <div>
                  <dt>{{ t('admin.read') }}</dt>
                  <dd class="mt-0.5 text-sm text-foreground tabular-nums">
                    {{ format.number(entry.readCount) }}
                  </dd>
                </div>
                <div>
                  <dt>{{ t('admin.stars') }}</dt>
                  <dd class="mt-0.5 text-sm text-foreground tabular-nums">
                    {{ format.number(entry.favoriteCount) }}
                  </dd>
                </div>
              </dl>

              <div class="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  :disabled="busyId === entry.id || entry.id === user?.id"
                  @click="toggleRole(entry)"
                >
                  <UserCog />
                  <span class="hidden sm:inline">
                    {{ entry.role === 'admin' ? t('admin.makeReader') : t('admin.makeAdmin') }}
                  </span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  :disabled="busyId === entry.id || entry.id === user?.id"
                  :aria-label="t('admin.signOutEverywhere')"
                  @click="revokeSessions(entry)"
                >
                  <LogOut />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  class="hover:text-destructive"
                  :disabled="busyId === entry.id || entry.id === user?.id"
                  :aria-label="t('admin.deleteAccount')"
                  @click="removeUser(entry)"
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
            <li
              v-if="!loadingUsers && !users.length"
              class="px-4 py-6 text-center text-sm text-muted-foreground"
            >
              {{ t('admin.noAccountMatches') }}
            </li>
            <li
              v-if="loadingUsers"
              class="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground"
            >
              <Loader2 class="size-4 animate-spin" aria-hidden="true" />
              {{ t('admin.loadingAccounts') }}
            </li>
          </ul>
        </section>
      </TabsContent>

      <TabsContent value="feeds" class="space-y-4">
        <section class="rounded-xl border bg-card p-4 sm:p-5">
          <h2 class="text-sm font-medium">{{ t('admin.addSharedFeed') }}</h2>
          <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
            {{ t('admin.addSharedHint') }}
          </p>
          <form class="mt-3 flex flex-col gap-2 sm:flex-row" @submit.prevent="addFeed">
            <Input
              v-model="newFeedUrl"
              type="url"
              placeholder="https://example.com/feed"
              :aria-label="t('admin.newFeedAria')"
              :disabled="addingFeed"
            />
            <Button
              type="submit"
              class="shrink-0"
              :disabled="addingFeed || !newFeedUrl.trim()"
            >
              <Loader2 v-if="addingFeed" class="animate-spin" />
              <Plus v-else />
              {{ t('admin.addFeed') }}
            </Button>
          </form>
        </section>

        <div class="relative flex items-center">
          <Search
            class="pointer-events-none absolute start-3 size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            v-model="feedQuery"
            type="search"
            :placeholder="t('admin.searchFeedsPlaceholder')"
            :aria-label="t('admin.searchFeeds')"
            class="ps-9"
          />
        </div>

        <section class="rounded-xl border bg-card">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5">
            <h2 class="text-sm font-medium">
              {{ t('admin.sharedFeeds') }}
              <span class="ms-1 text-muted-foreground tabular-nums">
                ({{ format.number(feeds.length) }})
              </span>
            </h2>
            <div class="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                :disabled="busyTool === 'refresh-feeds'"
                @click="runMaintenance('refresh-feeds', { only: 'failing' })"
              >
                <RefreshCw :class="cn(busyTool === 'refresh-feeds' && 'animate-spin')" />
                {{ t('admin.failingOnly') }}
              </Button>
              <Button
                variant="outline"
                size="sm"
                :disabled="busyTool === 'refresh-feeds'"
                @click="runMaintenance('refresh-feeds')"
              >
                <RefreshCw />
                {{ t('admin.refreshAll') }}
              </Button>
            </div>
          </div>
          <ul class="divide-y">
            <li
              v-for="feed in feeds"
              :key="feed.id"
              class="flex flex-wrap items-center gap-3 px-4 py-3"
            >
              <div class="min-w-0 flex-1 basis-48">
                <p class="flex flex-wrap items-center gap-2 text-sm font-medium">
                  <span class="truncate">{{ feed.title || hostOf(feed.url) }}</span>
                  <span v-if="feed.is_public" class="text-xs font-normal text-primary">
                    {{ t('admin.public') }}
                  </span>
                  <span v-else-if="feed.last_error" class="text-xs font-normal text-destructive">
                    {{ t('admin.error') }}
                  </span>
                </p>
                <p class="truncate text-xs text-muted-foreground">
                  {{ hostOf(feed.url) }} ·
                  {{
                    t('admin.lastTry', {
                      time: formatDateTime(feed.last_attempt_at || feed.last_fetched_at),
                    })
                  }}
                  <template v-if="feed.min_interval_minutes">
                    ·
                    {{
                      t('admin.everyMinutes', {
                        minutes: format.number(feed.min_interval_minutes),
                      })
                    }}
                  </template>
                </p>
                <p v-if="feed.last_error" class="truncate text-xs text-destructive">
                  {{ feed.last_error }}
                </p>
              </div>

              <dl class="flex items-center gap-4 text-xs text-muted-foreground">
                <div>
                  <dt>{{ t('admin.subs') }}</dt>
                  <dd class="mt-0.5 text-sm text-foreground tabular-nums">
                    {{ format.number(feed.subscriber_count) }}
                  </dd>
                </div>
                <div>
                  <dt>{{ t('admin.stories') }}</dt>
                  <dd class="mt-0.5 text-sm text-foreground tabular-nums">
                    {{ format.number(feed.item_count) }}
                  </dd>
                </div>
              </dl>

              <div class="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  :disabled="busyId === feed.id"
                  :aria-label="
                    feed.is_public ? t('admin.removePublic') : t('admin.makePublic')
                  "
                  @click="toggleFeedVisibility(feed)"
                >
                  <Globe :class="cn(feed.is_public && 'text-primary')" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  :disabled="busyId === feed.id"
                  :aria-label="t('settings.refreshFeedAria')"
                  @click="refreshFeed(feed)"
                >
                  <RefreshCw :class="cn(busyId === feed.id && 'animate-spin')" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  class="hover:text-destructive"
                  :disabled="busyId === feed.id || feed.is_public"
                  :aria-label="t('admin.deleteFeed')"
                  @click="removeFeed(feed)"
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
            <li
              v-if="!loadingFeeds && !feeds.length"
              class="px-4 py-6 text-center text-sm text-muted-foreground"
            >
              {{ t('admin.noFeedsMatch') }}
            </li>
            <li
              v-if="loadingFeeds"
              class="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground"
            >
              <Loader2 class="size-4 animate-spin" aria-hidden="true" />
              {{ t('admin.loadingFeeds') }}
            </li>
          </ul>
        </section>
      </TabsContent>

      <TabsContent value="content" class="space-y-4">
        <section class="rounded-xl border bg-card">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5">
            <div>
              <h2 class="text-sm font-medium">{{ t('admin.failedDownloads') }}</h2>
              <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                {{ t('admin.failedDownloadsHint') }}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              :disabled="busyTool === 'retry-content'"
              @click="runMaintenance('retry-content')"
            >
              <RefreshCw :class="cn(busyTool === 'retry-content' && 'animate-spin')" />
              {{ t('admin.retryNext') }}
            </Button>
          </div>

          <div class="border-b px-4 py-3">
            <div class="relative flex items-center">
              <Search
                class="pointer-events-none absolute start-3 size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                v-model="contentQuery"
                type="search"
                :placeholder="t('admin.searchFailuresPlaceholder')"
                :aria-label="t('admin.searchFailuresAria')"
                class="ps-9"
              />
            </div>
          </div>

          <ul class="divide-y">
            <li
              v-for="entry in content"
              :key="entry.id"
              class="flex flex-wrap items-center gap-3 px-4 py-3"
            >
              <div class="min-w-0 flex-1 basis-56">
                <p class="truncate text-sm font-medium">{{ entry.title }}</p>
                <p class="truncate text-xs text-muted-foreground">
                  {{ entry.feedTitle }} · {{ formatDateTime(entry.fetchedAt) }}
                </p>
                <p v-if="entry.error" class="truncate text-xs text-destructive">
                  {{ entry.error }}
                </p>
              </div>
              <span
                :class="
                  cn(
                    'text-xs',
                    entry.partial ? 'text-muted-foreground' : 'text-destructive'
                  )
                "
              >
                {{ entry.partial ? t('admin.preview') : t('admin.failed') }}
              </span>
              <div class="flex items-center gap-1">
                <Button variant="ghost" size="icon-sm" as-child>
                  <a
                    :href="entry.link"
                    target="_blank"
                    rel="noopener noreferrer"
                    :aria-label="t('admin.openOriginal')"
                  >
                    <ExternalLink />
                  </a>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  :disabled="busyId === entry.id"
                  @click="retryItem(entry)"
                >
                  <Loader2 v-if="busyId === entry.id" class="animate-spin" />
                  <RefreshCw v-else />
                  <span class="hidden sm:inline">{{ t('admin.retry') }}</span>
                </Button>
              </div>
            </li>
            <li
              v-if="!loadingContent && !content.length"
              class="px-4 py-6 text-center text-sm text-muted-foreground"
            >
              {{ t('admin.allDownloaded') }}
            </li>
            <li
              v-if="loadingContent"
              class="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground"
            >
              <Loader2 class="size-4 animate-spin" aria-hidden="true" />
              {{ t('admin.loadingQueue') }}
            </li>
          </ul>
        </section>

        <section class="rounded-xl border bg-card">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5">
            <div>
              <h2 class="flex items-center gap-2 text-sm font-medium">
                <Languages class="size-4 text-muted-foreground" aria-hidden="true" />
                {{ t('admin.translations') }}
              </h2>
              <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                {{ t('admin.translationsHint') }}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
              <span v-for="lang in overview?.translationsByLang ?? []" :key="lang.lang">
                {{ lang.lang }} {{ format.number(lang.count) }}
              </span>
            </div>
          </div>

          <div class="border-b px-4 py-3">
            <div class="relative flex items-center">
              <Search
                class="pointer-events-none absolute start-3 size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                v-model="translationQuery"
                type="search"
                :placeholder="t('admin.searchTranslationsPlaceholder')"
                :aria-label="t('admin.searchTranslationsAria')"
                class="ps-9"
              />
            </div>
          </div>

          <ul class="divide-y">
            <li
              v-for="entry in translations"
              :key="`${entry.itemId}:${entry.lang}`"
              class="flex flex-wrap items-center gap-3 px-4 py-3"
            >
              <div class="min-w-0 flex-1 basis-56">
                <p class="truncate text-sm font-medium">{{ entry.itemTitle }}</p>
                <p class="truncate text-xs text-muted-foreground">
                  {{ formatDateTime(entry.createdAt) }} ·
                  {{ t('admin.chars', { count: format.number(entry.chars) }) }}
                </p>
                <p v-if="entry.error" class="truncate text-xs text-destructive">
                  {{ entry.error }}
                </p>
              </div>
              <span class="text-xs text-muted-foreground" dir="ltr">{{ entry.lang }}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                class="hover:text-destructive"
                :disabled="busyId === `t:${entry.itemId}:${entry.lang}`"
                :aria-label="t('admin.dropTranslation', { lang: entry.lang })"
                @click="deleteTranslation(entry)"
              >
                <Trash2 />
              </Button>
            </li>
            <li
              v-if="!loadingTranslations && !translations.length"
              class="px-4 py-6 text-center text-sm text-muted-foreground"
            >
              {{ t('admin.noTranslations') }}
            </li>
            <li
              v-if="loadingTranslations"
              class="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground"
            >
              <Loader2 class="size-4 animate-spin" aria-hidden="true" />
              {{ t('admin.loadingTranslations') }}
            </li>
          </ul>
        </section>
      </TabsContent>

      <TabsContent value="system" class="space-y-4">
        <section class="rounded-xl border bg-card p-4 sm:p-5">
          <h2 class="text-sm font-medium">{{ t('admin.runtime') }}</h2>
          <dl class="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <dt class="text-[13px] text-muted-foreground">{{ t('admin.node') }}</dt>
              <dd class="mt-0.5 font-medium">{{ system?.node ?? '—' }}</dd>
            </div>
            <div>
              <dt class="text-[13px] text-muted-foreground">{{ t('admin.uptime') }}</dt>
              <dd class="mt-0.5 font-medium tabular-nums">
                {{ formatUptime(system?.uptimeSeconds) }}
              </dd>
            </div>
            <div>
              <dt class="text-[13px] text-muted-foreground">{{ t('admin.cache') }}</dt>
              <dd class="mt-0.5 flex flex-wrap items-center gap-1.5 font-medium">
                <span
                  :class="
                    cn(
                      'size-1.5 rounded-full',
                      system?.cache === 'up' ? 'bg-primary' : 'bg-destructive'
                    )
                  "
                  aria-hidden="true"
                />
                {{ system?.cache ?? '—' }}
                <span class="text-xs font-normal text-muted-foreground tabular-nums">
                  {{ t('admin.keys', { count: format.number(system?.cacheKeys ?? 0) }) }}
                </span>
              </dd>
            </div>
            <div>
              <dt class="text-[13px] text-muted-foreground">{{ t('admin.database') }}</dt>
              <dd class="mt-0.5 font-medium tabular-nums">
                {{ formatBytes(system?.dbSizeBytes) }}
                <span class="block text-xs font-normal text-muted-foreground">
                  {{ t('admin.tables', { count: format.number(system?.tables ?? 0) }) }}
                </span>
              </dd>
            </div>
            <div class="col-span-2">
              <dt class="text-[13px] text-muted-foreground">{{ t('admin.embeddingModel') }}</dt>
              <dd class="mt-0.5 truncate font-medium">
                {{ system?.model ?? '—' }}
                <span class="text-xs font-normal text-muted-foreground">
                  {{ t('admin.dimensions', { count: format.number(system?.dimensions ?? 0) }) }}
                </span>
              </dd>
            </div>
            <div class="col-span-2">
              <dt class="text-[13px] text-muted-foreground">{{ t('admin.siteUrl') }}</dt>
              <dd class="mt-0.5 truncate font-medium" dir="ltr">{{ system?.siteUrl ?? '—' }}</dd>
            </div>
          </dl>
        </section>

        <section class="rounded-xl border bg-card p-4 sm:p-5">
          <h2 class="flex items-center gap-2 text-sm font-medium">
            <Wrench class="size-4 text-muted-foreground" aria-hidden="true" />
            {{ t('admin.maintenance') }}
          </h2>
          <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
            {{ t('admin.maintenanceHint') }}
          </p>
          <div class="mt-4 flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              :disabled="busyTool === 'reclassify'"
              @click="runMaintenance('reclassify')"
            >
              <Tag :class="cn(busyTool === 'reclassify' && 'animate-spin')" />
              {{ t('admin.reclassify') }}
            </Button>
            <Button
              variant="outline"
              size="sm"
              :disabled="busyTool === 'repair-links'"
              @click="runMaintenance('repair-links')"
            >
              <Wrench :class="cn(busyTool === 'repair-links' && 'animate-spin')" />
              {{ t('admin.repairLinks') }}
            </Button>
            <Button
              variant="outline"
              size="sm"
              :disabled="busyTool === 'prune-sessions'"
              @click="runMaintenance('prune-sessions')"
            >
              <Eraser />
              {{ t('admin.pruneExpired') }}
            </Button>
            <Button
              variant="outline"
              size="sm"
              :disabled="busyTool === 'clear-cache'"
              @click="runMaintenance('clear-cache', { confirm: t('admin.flushConfirm') })"
            >
              <Eraser :class="cn(busyTool === 'clear-cache' && 'animate-spin')" />
              {{ t('admin.flushCache') }}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              :disabled="busyTool === 'reindex'"
              @click="runMaintenance('reindex', { confirm: t('admin.reindexAllConfirm') })"
            >
              <RotateCcw :class="cn(busyTool === 'reindex' && 'animate-spin')" />
              {{ t('admin.reindexAll') }}
            </Button>
          </div>
        </section>

        <section class="rounded-xl border bg-card p-4 sm:p-5">
          <h2 class="flex items-center gap-2 text-sm font-medium">
            <Download class="size-4 text-muted-foreground" aria-hidden="true" />
            {{ t('admin.dataExport') }}
          </h2>
          <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
            {{ t('admin.dataExportHint') }}
          </p>
          <div class="mt-4 space-y-3">
            <div class="flex flex-wrap items-center gap-2">
              <span class="w-16 text-[13px] font-medium text-muted-foreground">
                {{ t('admin.accounts') }}
              </span>
              <Button variant="outline" size="sm" as-child>
                <a href="/api/admin/export?type=users&format=csv" download>
                  <FileText />
                  CSV
                </a>
              </Button>
              <Button variant="outline" size="sm" as-child>
                <a href="/api/admin/export?type=users&format=json" download>
                  <Download />
                  JSON
                </a>
              </Button>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="w-16 text-[13px] font-medium text-muted-foreground">
                {{ t('admin.feeds') }}
              </span>
              <Button variant="outline" size="sm" as-child>
                <a href="/api/admin/export?type=feeds&format=csv" download>
                  <FileText />
                  CSV
                </a>
              </Button>
              <Button variant="outline" size="sm" as-child>
                <a href="/api/admin/export?type=feeds&format=json" download>
                  <Download />
                  JSON
                </a>
              </Button>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="w-16 text-[13px] font-medium text-muted-foreground">
                {{ t('admin.storiesCsv') }}
              </span>
              <Button variant="outline" size="sm" as-child>
                <a href="/api/admin/export?type=items&format=csv" download>
                  <FileText />
                  CSV
                </a>
              </Button>
              <Button variant="outline" size="sm" as-child>
                <a href="/api/admin/export?type=items&format=json" download>
                  <Download />
                  JSON
                </a>
              </Button>
            </div>
          </div>
        </section>

        <section class="rounded-xl border bg-card">
          <div class="flex items-center justify-between gap-2 border-b px-4 py-3.5">
            <h2 class="flex items-center gap-2 font-display text-lg leading-snug font-medium">
              <Gauge class="size-4 text-muted-foreground" aria-hidden="true" />
              {{ t('admin.auditLog') }}
            </h2>
            <span class="text-xs text-muted-foreground tabular-nums">
              {{ format.number(audit.length) }}
            </span>
          </div>
          <ScrollArea class="h-[22rem]">
            <ul class="divide-y">
              <li
                v-for="entry in audit"
                :key="entry.id"
                class="px-4 py-2.5 text-sm"
              >
                <div class="flex flex-wrap items-center gap-x-2">
                  <span class="font-medium">{{ actionLabel(entry.action) }}</span>
                  <span v-if="entry.target" class="text-xs text-muted-foreground">
                    {{ entry.target }}
                  </span>
                  <span class="ms-auto shrink-0 text-xs text-muted-foreground">
                    {{ formatDateTime(entry.createdAt) }}
                  </span>
                </div>
                <p class="text-xs text-muted-foreground">
                  {{ t('admin.by', { actor: entry.actor }) }}
                </p>
              </li>
              <li
                v-if="!audit.length"
                class="px-4 py-6 text-center text-sm text-muted-foreground"
              >
                {{ t('admin.nothingRecorded') }}
              </li>
            </ul>
          </ScrollArea>
        </section>
      </TabsContent>
    </Tabs>

    <MobileNav active="settings" @search="navigateTo('/reader')" />

    <ConfirmDialog
      v-model="confirmOpen"
      :title="confirm?.title"
      :description="confirm?.description"
      :confirm-label="confirm?.confirmLabel"
      :cancel-label="t('action.cancel')"
      :destructive="confirm?.destructive ?? true"
      @confirm="runConfirm"
    />

    <AppToast :message="notice?.message" :type="notice?.type" />
  </div>
</template>
