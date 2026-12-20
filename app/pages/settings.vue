<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  Bell,
  BellOff,
  Clock,
  Download,
  Laptop,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  TriangleAlert,
  Trash2,
  Upload,
} from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  ACCENTS,
  FONTS,
  TEXT_SIZES,
  THEMES,
  accentSwatch,
} from '@/lib/appearance.js';
import { hostOf } from '@/utils/format.js';
import { cn } from '@/lib/utils';

const { user } = useAuth();
const { locale, setLocale, locales, t, format } = useI18n();
const { prefs, update, reset } = useAppearance();

useHead(() => ({ title: `${t('settings.title')} · Feedwire` }));
useSeoMeta({ robots: 'noindex,nofollow' });
const {
  state,
  loadFeeds,
  refreshFeed,
  setFeedInterval,
  setFeedNotify,
  removeFeed,
  importOpml,
  exportOpml,
} = useReader();

const INTERVALS = [15, 30, 60, 180, 720, 1440, 0];

const fileInput = ref(null);
const importing = ref(false);
const feedQuery = ref('');

const sessions = ref([]);
const sessionsLoading = ref(false);
const sessionsError = ref(null);
const sessionBusy = ref(null);

const exportBusy = ref(false);
const exportError = ref(null);

const deletePassword = ref('');
const deleteConfirm = ref('');
const deleteBusy = ref(false);
const deleteError = ref(null);
const notice = ref(null);
const confirm = ref(null);
const confirmOpen = computed({
  get: () => Boolean(confirm.value),
  set: (value) => {
    if (!value) confirm.value = null;
  },
});

const pushSupported = ref(false);
const pushSubscribed = ref(false);
const pushBusy = ref(false);

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index);
  }
  return output;
}

async function refreshPushState() {
  if (!import.meta.client) return;
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
  pushSupported.value = true;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    pushSubscribed.value = Boolean(subscription);
  } catch {
    pushSubscribed.value = false;
  }
}

async function enablePush() {
  if (pushBusy.value) return;
  pushBusy.value = true;
  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      notify(t('settings.pushPermission'));
      return;
    }
    const { publicKey } = await $fetch('/api/push/public-key');
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
    await $fetch('/api/push/subscribe', {
      method: 'POST',
      body: { subscription: subscription.toJSON() },
    });
    pushSubscribed.value = true;
    notify(t('settings.pushEnabled'));
  } catch (error) {
    notify(errorMessage(error));
  } finally {
    pushBusy.value = false;
  }
}

async function disablePush() {
  if (pushBusy.value) return;
  pushBusy.value = true;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await $fetch('/api/push/unsubscribe', {
        method: 'POST',
        body: { endpoint: subscription.endpoint },
      });
      await subscription.unsubscribe();
    }
    pushSubscribed.value = false;
    notify(t('settings.pushDisabled'));
  } catch (error) {
    notify(errorMessage(error));
  } finally {
    pushBusy.value = false;
  }
}

async function testPush() {
  try {
    const data = await $fetch('/api/push/test', { method: 'POST' });
    notify(data.sent ? t('settings.pushTestSent') : t('settings.pushNoDevice'));
  } catch (error) {
    notify(errorMessage(error));
  }
}

let noticeTimer = null;

function notify(message) {
  notice.value = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice.value = null;
  }, 4200);
}

function errorMessage(error) {
  return error?.data?.error ?? error?.message ?? t('common.error');
}

function runConfirm() {
  const action = confirm.value?.onConfirm;
  confirm.value = null;
  action?.();
}

async function loadSessions() {
  if (!user.value) return;
  sessionsLoading.value = true;
  sessionsError.value = null;
  try {
    const data = await $fetch('/api/auth/sessions');
    sessions.value = data.sessions ?? [];
  } catch (error) {
    sessionsError.value = errorMessage(error);
  } finally {
    sessionsLoading.value = false;
  }
}

async function revokeSession(entry) {
  sessionBusy.value = entry.id;
  try {
    await $fetch(`/api/auth/sessions/${entry.id}`, { method: 'DELETE' });
    notify(t('settings.deviceRevoked'));
    await loadSessions();
  } catch (error) {
    sessionsError.value = errorMessage(error);
  } finally {
    sessionBusy.value = null;
  }
}

async function performRevokeOthers(includeCurrent) {
  sessionBusy.value = includeCurrent ? 'all' : 'others';
  try {
    const data = await $fetch('/api/auth/sessions', {
      method: 'DELETE',
      query: includeCurrent ? { all: 1 } : {},
    });
    if (includeCurrent) {
      user.value = null;
      await navigateTo('/login');
      return;
    }
    notify(
      data.revoked
        ? t(data.revoked === 1 ? 'settings.signedOutOne' : 'settings.signedOutOthers', {
            count: format.number(data.revoked),
          })
        : t('settings.noOtherDevices')
    );
    await loadSessions();
  } catch (error) {
    sessionsError.value = errorMessage(error);
  } finally {
    sessionBusy.value = null;
  }
}

function revokeOthers(includeCurrent = false) {
  confirm.value = {
    title: t('settings.confirmTitle'),
    description: includeCurrent
      ? t('settings.signOutAllQuestion')
      : t('settings.signOutOthersQuestion'),
    confirmLabel: includeCurrent
      ? t('settings.signOutEverywhere')
      : t('settings.signOutOthers'),
    destructive: includeCurrent,
    onConfirm: () => performRevokeOthers(includeCurrent),
  };
}

async function exportAccount() {
  if (exportBusy.value) return;
  exportBusy.value = true;
  exportError.value = null;
  try {
    const response = await $fetch.raw('/api/account/export', {
      responseType: 'blob',
    });
    const disposition = response.headers.get('content-disposition') ?? '';
    const filename =
      /filename="([^"]+)"/.exec(disposition)?.[1] ?? 'feedwire-account.json';
    const url = URL.createObjectURL(response._data);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    exportError.value = errorMessage(error);
  } finally {
    exportBusy.value = false;
  }
}

async function performDeleteAccount() {
  deleteBusy.value = true;
  deleteError.value = null;
  try {
    await $fetch('/api/account', {
      method: 'DELETE',
      body: { password: deletePassword.value, confirm: deleteConfirm.value },
    });
    user.value = null;
    await navigateTo('/');
  } catch (error) {
    deleteError.value = errorMessage(error);
  } finally {
    deleteBusy.value = false;
  }
}

function deleteAccount() {
  if (deleteBusy.value) return;
  if (deleteConfirm.value.trim().toUpperCase() !== 'DELETE') {
    deleteError.value = t('settings.deleteConfirmError');
    return;
  }
  deleteError.value = null;
  confirm.value = {
    title: t('settings.deleteAccount'),
    description: t('settings.deleteConfirmQuestion'),
    confirmLabel: t('settings.deleteMyAccount'),
    destructive: true,
    onConfirm: performDeleteAccount,
  };
}

const filteredFeeds = computed(() => {
  const q = feedQuery.value.trim().toLowerCase();
  if (!q) return state.value.feeds;
  return state.value.feeds.filter((feed) =>
    `${feed.title ?? ''} ${hostOf(feed.url)}`.toLowerCase().includes(q)
  );
});

onMounted(() => {
  if (user.value) loadFeeds().catch(() => {});
  loadSessions();
  refreshPushState();
});

onBeforeUnmount(() => clearTimeout(noticeTimer));

async function onFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  importing.value = true;
  try {
    await importOpml(file);
  } finally {
    importing.value = false;
    event.target.value = '';
  }
}

function confirmRemove(feed) {
  confirm.value = {
    title: t('settings.confirmTitle'),
    description: t('settings.unsubscribeQuestion', {
      feed: feed.title || hostOf(feed.url),
    }),
    confirmLabel: t('settings.unsubscribeConfirm'),
    destructive: true,
    onConfirm: () => removeFeed(feed),
  };
}

function goSearch() {
  navigateTo('/reader');
}
</script>

<template>
  <div class="mx-auto max-w-[760px] px-4 py-6 pb-24 sm:px-6 sm:py-8 lg:pb-8">
    <header class="mb-6 flex flex-wrap items-start justify-between gap-3 border-b pb-5">
      <div>
        <h1 class="font-display text-3xl leading-tight font-medium">
          {{ t('settings.title') }}
        </h1>
        <p class="mt-2 text-sm text-muted-foreground">
          {{ t('settings.subtitle') }}
        </p>
      </div>
      <Button
        v-if="user?.role === 'admin'"
        variant="outline"
        size="sm"
        as-child
      >
        <NuxtLink to="/admin">
          <ShieldCheck />
          {{ t('settings.admin') }}
        </NuxtLink>
      </Button>
    </header>

    <p
      v-if="notice"
      class="mb-4 rounded-md border bg-muted/50 px-3.5 py-2.5 text-[13px] text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      {{ notice }}
    </p>

    <Tabs default-value="appearance">
      <TabsList class="mb-6">
        <TabsTrigger value="appearance">{{ t('settings.appearance') }}</TabsTrigger>
        <TabsTrigger value="feeds">{{ t('settings.feeds') }}</TabsTrigger>
        <TabsTrigger value="account">{{ t('settings.account') }}</TabsTrigger>
      </TabsList>

      <TabsContent value="appearance" class="space-y-4">
        <section class="divide-y rounded-xl border bg-card">
          <div class="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:items-center sm:gap-6 sm:p-5">
            <div>
              <h2 class="text-sm font-medium">{{ t('settings.language') }}</h2>
              <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                {{ t('settings.languageHint') }}
              </p>
            </div>
            <ToggleGroup
              :model-value="locale"
              type="single"
              class="w-full"
              :aria-label="t('settings.language')"
              @update:model-value="(value) => value && setLocale(value)"
            >
              <ToggleGroupItem
                v-for="entry in locales"
                :key="entry.id"
                :value="entry.id"
                class="h-9 flex-1 text-xs"
              >
                {{ entry.label }}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          <div class="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:items-center sm:gap-6 sm:p-5">
            <div>
              <h2 class="text-sm font-medium">{{ t('settings.notifications') }}</h2>
              <p v-if="!pushSupported" class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                {{ t('settings.pushUnsupported') }}
              </p>
            </div>
            <div v-if="pushSupported" class="flex flex-wrap items-center gap-2">
              <Button
                v-if="!pushSubscribed"
                size="sm"
                :disabled="pushBusy"
                @click="enablePush"
              >
                <Bell />
                {{ t('settings.pushEnable') }}
              </Button>
              <template v-else>
                <Button
                  variant="outline"
                  size="sm"
                  :disabled="pushBusy"
                  @click="disablePush"
                >
                  <BellOff />
                  {{ t('settings.pushDisable') }}
                </Button>
                <Button variant="ghost" size="sm" @click="testPush">
                  {{ t('settings.pushTest') }}
                </Button>
              </template>
            </div>
          </div>

          <div class="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:items-center sm:gap-6 sm:p-5">
            <div>
              <h2 class="text-sm font-medium">{{ t('settings.theme') }}</h2>
              <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                {{ t('settings.themeHint') }}
              </p>
            </div>
            <ToggleGroup
              :model-value="prefs.theme"
              type="single"
              class="w-full"
              :aria-label="t('settings.theme')"
              @update:model-value="(value) => value && update({ theme: value })"
            >
              <ToggleGroupItem
                v-for="theme in THEMES"
                :key="theme.id"
                :value="theme.id"
                class="h-9 flex-1 text-xs"
              >
                {{ t(`appearance.${theme.id}`) }}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          <div class="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:items-center sm:gap-6 sm:p-5">
            <div>
              <h2 class="text-sm font-medium">{{ t('settings.accent') }}</h2>
              <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                {{ t('settings.accentHint') }}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2.5">
              <button
                v-for="accent in ACCENTS"
                :key="accent.id"
                type="button"
                :aria-label="t(`appearance.${accent.id}`)"
                :aria-pressed="prefs.accent === accent.id"
                :class="
                  cn(
                    'size-9 rounded-full outline-none ring-offset-2 ring-offset-background transition-[opacity,box-shadow] duration-150 focus-visible:ring-[3px] focus-visible:ring-ring/40',
                    accentSwatch(accent.id),
                    prefs.accent === accent.id
                      ? 'ring-2 ring-ring'
                      : 'opacity-75 hover:opacity-100'
                  )
                "
                @click="update({ accent: accent.id })"
              />
            </div>
          </div>

          <div class="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:items-center sm:gap-6 sm:p-5">
            <div>
              <h2 class="text-sm font-medium">{{ t('settings.font') }}</h2>
              <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                {{ t('settings.fontHint') }}
              </p>
            </div>
            <ToggleGroup
              :model-value="prefs.font"
              type="single"
              class="w-full"
              :aria-label="t('settings.font')"
              @update:model-value="(value) => value && update({ font: value })"
            >
              <ToggleGroupItem
                v-for="font in FONTS"
                :key="font.id"
                :value="font.id"
                class="h-9 flex-1 text-xs"
              >
                {{ t(`appearance.${font.id}`) }}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          <div class="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:items-center sm:gap-6 sm:p-5">
            <div>
              <h2 class="text-sm font-medium">{{ t('settings.textSize') }}</h2>
              <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                {{ t('settings.textSizeHint') }}
              </p>
            </div>
            <ToggleGroup
              :model-value="prefs.size"
              type="single"
              class="w-full"
              :aria-label="t('settings.textSize')"
              @update:model-value="(value) => value && update({ size: value })"
            >
              <ToggleGroupItem
                v-for="size in TEXT_SIZES"
                :key="size.id"
                :value="size.id"
                class="h-9 flex-1 text-xs"
              >
                {{ t(`appearance.${size.id}`) }}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        </section>

        <div class="flex justify-end">
          <Button variant="outline" size="sm" @click="reset">
            <RotateCcw />
            {{ t('settings.resetDefaults') }}
          </Button>
        </div>
      </TabsContent>

      <TabsContent value="feeds" class="space-y-4">
        <section class="rounded-xl border bg-card p-4 sm:p-5">
          <h2 class="text-sm font-medium">{{ t('settings.subscriptions') }}</h2>
          <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
            {{ t('settings.subscriptionsHint') }}
          </p>

          <input
            ref="fileInput"
            type="file"
            accept=".opml,.xml,text/xml,application/xml"
            class="hidden"
            @change="onFile"
          />

          <div v-if="user" class="mt-3 flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              :disabled="importing"
              @click="fileInput?.click()"
            >
              <Upload />
              {{ importing ? t('settings.importing') : t('settings.importOpml') }}
            </Button>
            <Button variant="outline" size="sm" @click="exportOpml">
              <Download />
              {{ t('settings.exportOpml') }}
            </Button>
          </div>

          <p v-else class="mt-3 text-sm text-muted-foreground">
            <NuxtLink to="/login" class="text-primary underline underline-offset-2">
              {{ t('action.signIn') }}
            </NuxtLink>
            {{ t('settings.signInFeedsHint') }}
          </p>
        </section>

        <section v-if="user" class="rounded-xl border bg-card">
          <div class="flex items-center justify-between border-b px-4 py-3.5">
            <h2 class="text-sm font-medium">{{ t('settings.yourFeeds') }}</h2>
            <span class="text-xs text-muted-foreground tabular-nums">
              {{ format.number(state.feeds.length) }}
            </span>
          </div>

          <div class="border-b px-4 py-3">
            <div class="relative flex items-center">
              <Search
                class="pointer-events-none absolute start-2.5 size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                v-model="feedQuery"
                type="search"
                :placeholder="t('sidebar.searchFeeds')"
                :aria-label="t('sidebar.searchFeeds')"
                class="h-9 ps-8 text-sm"
              />
            </div>
          </div>

          <ul class="divide-y">
            <li
              v-for="feed in filteredFeeds"
              :key="feed.id"
              class="flex flex-wrap items-center gap-2 px-4 py-3"
            >
              <div class="min-w-0 flex-1 basis-48">
                <p class="truncate text-sm font-medium">
                  {{ feed.title || hostOf(feed.url) }}
                </p>
                <p class="truncate text-xs text-muted-foreground">
                  {{ hostOf(feed.url) }}
                  <span v-if="feed.last_error" class="text-destructive">
                    · {{ feed.last_error }}
                  </span>
                </p>
              </div>
              <span
                v-if="feed.unread_count"
                class="text-xs text-muted-foreground tabular-nums"
              >
                {{ format.number(feed.unread_count) }}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger as-child>
                  <Button
                    variant="ghost"
                    size="sm"
                    class="shrink-0 gap-1 px-2 text-xs text-muted-foreground"
                    :aria-label="
                      t('settings.feedIntervalAria', {
                        feed: feed.title || hostOf(feed.url),
                      })
                    "
                  >
                    <Clock class="size-3.5" />
                    {{ format.interval(feed.fetch_interval_minutes) }}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    v-for="option in INTERVALS"
                    :key="option"
                    @select="setFeedInterval(feed, option)"
                  >
                    {{ t(`settings.interval.${option}`) }}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                variant="ghost"
                size="icon-sm"
                :aria-pressed="!!feed.notify"
                :aria-label="
                  feed.notify ? t('settings.feedNotifyOff') : t('settings.feedNotifyOn')
                "
                :class="feed.notify && 'text-primary'"
                @click="setFeedNotify(feed, !feed.notify)"
              >
                <Bell v-if="feed.notify" />
                <BellOff v-else />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                :aria-label="t('settings.refreshFeedAria')"
                @click="refreshFeed(feed)"
              >
                <RefreshCw />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                class="hover:text-destructive"
                :aria-label="t('settings.unsubscribeAria')"
                @click="confirmRemove(feed)"
              >
                <Trash2 />
              </Button>
            </li>
          </ul>

          <p
            v-if="state.feeds.length && !filteredFeeds.length"
            class="px-4 py-6 text-center text-sm text-muted-foreground"
          >
            {{ t('settings.noFeedsMatch') }}
          </p>

          <p
            v-if="!state.feeds.length"
            class="px-4 py-6 text-center text-sm text-muted-foreground"
          >
            {{ t('settings.noFeedsYet') }}
          </p>
        </section>
      </TabsContent>

      <TabsContent value="account" class="space-y-4">
        <p
          v-if="!user"
          class="rounded-xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground"
        >
          <NuxtLink to="/login" class="text-primary underline underline-offset-2">
            {{ t('action.signIn') }}
          </NuxtLink>
        </p>

        <template v-else>
          <section class="rounded-xl border bg-card p-4 sm:p-5">
            <h2 class="text-sm font-medium">{{ t('settings.profile') }}</h2>
            <dl class="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt class="text-[13px] text-muted-foreground">{{ t('settings.name') }}</dt>
                <dd class="mt-0.5 font-medium">{{ user.displayName || '—' }}</dd>
              </div>
              <div>
                <dt class="text-[13px] text-muted-foreground">{{ t('settings.email') }}</dt>
                <dd class="mt-0.5 truncate font-medium" dir="ltr">{{ user.email }}</dd>
              </div>
              <div>
                <dt class="text-[13px] text-muted-foreground">{{ t('settings.role') }}</dt>
                <dd class="mt-0.5 font-medium">
                  {{ t(user.role === 'admin' ? 'settings.roleAdmin' : 'settings.roleUser') }}
                </dd>
              </div>
              <div>
                <dt class="text-[13px] text-muted-foreground">
                  {{ t('settings.subscriptionsCount') }}
                </dt>
                <dd class="mt-0.5 font-medium tabular-nums">
                  {{ format.number(state.feeds.length) }}
                </dd>
              </div>
            </dl>
          </section>

          <section class="rounded-xl border bg-card">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5 sm:px-5">
              <div>
                <h2 class="flex items-center gap-2 text-sm font-medium">
                  <Laptop class="size-4 text-muted-foreground" aria-hidden="true" />
                  {{ t('settings.devices') }}
                </h2>
                <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                  {{ t('settings.sessionsHint') }}
                </p>
              </div>
              <span class="text-xs text-muted-foreground tabular-nums">
                {{ format.number(sessions.length) }}
                {{ t('settings.deviceCount') }}
              </span>
            </div>

            <ul class="divide-y">
              <li
                v-for="entry in sessions"
                :key="entry.id"
                class="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5"
              >
                <div class="min-w-0 flex-1 basis-48">
                  <p class="flex items-center gap-2 truncate text-sm font-medium">
                    {{ format.device(entry.userAgent) }}
                    <span v-if="entry.current" class="text-xs font-normal text-muted-foreground">
                      {{ t('settings.thisDevice') }}
                    </span>
                  </p>
                  <p class="truncate text-xs text-muted-foreground">
                    {{
                      t('settings.activeAgo', {
                        time: format.timeAgo(entry.lastSeenAt || entry.createdAt),
                        time2: format.timeAgo(entry.createdAt),
                      })
                    }}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  :disabled="sessionBusy === entry.id"
                  :aria-label="
                    t('settings.signOutDeviceAria', {
                      device: format.device(entry.userAgent),
                    })
                  "
                  @click="revokeSession(entry)"
                >
                  <Loader2 v-if="sessionBusy === entry.id" class="animate-spin" />
                  <LogOut v-else />
                </Button>
              </li>
              <li
                v-if="sessionsLoading"
                class="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground sm:px-5"
              >
                <Loader2 class="size-4 animate-spin" aria-hidden="true" />
                {{ t('settings.loadingDevices') }}
              </li>
              <li
                v-if="!sessionsLoading && !sessions.length"
                class="px-4 py-6 text-center text-sm text-muted-foreground sm:px-5"
              >
                {{ t('settings.noSessions') }}
              </li>
            </ul>

            <p v-if="sessionsError" class="px-4 pb-3 text-[13px] text-destructive sm:px-5" role="alert">
              {{ sessionsError }}
            </p>

            <div class="flex flex-wrap gap-2 border-t px-4 py-3.5 sm:px-5">
              <Button
                variant="outline"
                size="sm"
                :disabled="!!sessionBusy"
                @click="revokeOthers(false)"
              >
                <LogOut />
                {{ t('settings.signOutOthers') }}
              </Button>
              <Button
                variant="outline"
                size="sm"
                :disabled="!!sessionBusy"
                @click="revokeOthers(true)"
              >
                <LogOut />
                {{ t('settings.signOutEverywhere') }}
              </Button>
            </div>
          </section>

          <section class="rounded-xl border bg-card p-4 sm:p-5">
            <h2 class="text-sm font-medium">{{ t('settings.yourData') }}</h2>
            <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
              {{ t('settings.dataHint') }}
            </p>
            <div class="mt-3 flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" :disabled="exportBusy" @click="exportAccount">
                <Loader2 v-if="exportBusy" class="animate-spin" />
                <Download v-else />
                {{ t('settings.exportData') }}
              </Button>
              <span v-if="exportError" class="text-[13px] text-destructive" role="alert">
                {{ exportError }}
              </span>
            </div>
          </section>

          <section class="rounded-xl border border-destructive/40 bg-card p-4 sm:p-5">
            <h2 class="flex items-center gap-2 text-sm font-medium text-destructive">
              <TriangleAlert class="size-4" aria-hidden="true" />
              {{ t('settings.deleteAccount') }}
            </h2>
            <p class="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
              {{ t('settings.deleteHint') }}
            </p>
            <div class="mt-3 grid gap-2 sm:grid-cols-2">
              <Input
                v-model="deletePassword"
                type="password"
                dir="ltr"
                :placeholder="t('settings.passwordPlaceholder')"
                :aria-label="t('settings.passwordAria')"
                autocomplete="current-password"
                class="h-9 text-sm"
              />
              <Input
                v-model="deleteConfirm"
                type="text"
                dir="ltr"
                :placeholder="t('settings.typeDelete')"
                :aria-label="t('settings.typeDeleteAria')"
                class="h-9 text-sm"
              />
            </div>
            <div class="mt-3 flex flex-wrap items-center gap-2">
              <Button
                variant="destructive"
                size="sm"
                :disabled="deleteBusy || !deletePassword || !deleteConfirm"
                @click="deleteAccount"
              >
                <Loader2 v-if="deleteBusy" class="animate-spin" />
                <Trash2 v-else />
                {{ t('settings.deleteMyAccount') }}
              </Button>
              <span v-if="deleteError" class="text-[13px] text-destructive" role="alert">
                {{ deleteError }}
              </span>
            </div>
          </section>
        </template>
      </TabsContent>
    </Tabs>

    <ConfirmDialog
      v-model="confirmOpen"
      :title="confirm?.title"
      :description="confirm?.description"
      :confirm-label="confirm?.confirmLabel"
      :cancel-label="t('action.cancel')"
      :destructive="confirm?.destructive ?? true"
      @confirm="runConfirm"
    />

    <MobileNav active="settings" @search="goSearch" />
  </div>
</template>
