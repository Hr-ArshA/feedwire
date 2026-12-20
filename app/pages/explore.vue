<script setup>
import { computed, ref } from 'vue';
import { Check, Loader2, Plus, Search } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { CATALOG_TAGS } from '@/lib/popular-feeds.js';
import { hostOf } from '@/utils/format.js';
import { cn } from '@/lib/utils';

useSeoMeta({
  title: 'Explore feeds · Feedwire',
  description:
    'Browse hand-picked RSS feeds across technology, security, world news, science, design, gaming and Persian tech. Add any of them to your reader in one tap.',
  ogTitle: 'Explore feeds · Feedwire',
  ogDescription:
    'Hand-picked RSS feeds across technology, security, world news, science, design, gaming and Persian tech.',
});

const { user } = useAuth();
const { t, format } = useI18n();
const config = useRuntimeConfig();
const siteUrl = String(config.public.siteUrl || '').replace(/\/+$/, '');

useHead({
  title: 'Explore feeds · Feedwire',
  link: [{ rel: 'canonical', href: `${siteUrl}/explore` }],
});

const requestFetch = useRequestFetch();

const { data, pending, error, refresh } = await useAsyncData(
  'explore',
  () => requestFetch('/api/explore')
);

const signedIn = computed(() => Boolean(data.value?.signedIn || user.value));

const query = ref('');
const tag = ref(null);
const adding = ref(null);
const notice = ref(null);
let noticeTimer = null;

const searchInput = ref(null);

function focusSearch() {
  searchInput.value?.$el?.focus();
}

function notify(message, type = 'info') {
  notice.value = { message, type };
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice.value = null;
  }, 4000);
}

const visibleFeeds = computed(() => {
  const list = data.value?.catalog ?? [];
  const q = query.value.trim().toLowerCase();
  return list.filter((feed) => {
    if (tag.value && feed.tag !== tag.value) return false;
    if (!q) return true;
    return `${feed.title} ${feed.description} ${feed.tag} ${hostOf(feed.url)}`
      .toLowerCase()
      .includes(q);
  });
});

function initials(title) {
  return String(title ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
}

async function add(feed) {
  if (!signedIn.value) {
    await navigateTo('/login');
    return;
  }
  if (adding.value || feed.subscribed) return;
  adding.value = feed.url;
  try {
    const result = await $fetch('/api/feeds', {
      method: 'POST',
      body: { url: feed.url },
    });
    feed.subscribed = true;
    feed.subscribers = (feed.subscribers ?? 0) + 1;
    notify(
      result?.reused
        ? t('explore.notifyReused', { title: feed.title })
        : t('explore.notifyAdded', { title: feed.title })
    );
  } catch (requestError) {
    notify(
      requestError?.data?.error ??
        requestError?.message ??
        t('explore.notifyFailed'),
      'error'
    );
  } finally {
    adding.value = null;
  }
}

function chipClass(active) {
  return cn(
    'inline-flex h-9 shrink-0 items-center rounded-md border px-3 text-xs font-medium outline-none transition-colors duration-150 focus-visible:ring-[3px] focus-visible:ring-ring/40',
    active
      ? 'border-transparent bg-secondary text-foreground'
      : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground'
  );
}
</script>

<template>
  <div class="mx-auto max-w-[1200px] px-4 py-8 pb-24 sm:px-6 lg:pb-8">
    <header class="mb-6 border-b pb-6">
      <h1 class="font-display text-3xl leading-tight font-medium sm:text-4xl">
        {{ t('explore.title') }}
      </h1>
      <p class="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
        {{ t('explore.description') }}
      </p>
    </header>

    <div class="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
      <div class="relative flex min-w-0 flex-1 items-center">
        <Search
          class="pointer-events-none absolute start-3 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          ref="searchInput"
          v-model="query"
          type="search"
          :placeholder="t('explore.searchPlaceholder')"
          :aria-label="t('explore.searchAria')"
          class="ps-9"
        />
      </div>
      <Button v-if="!signedIn" as-child class="shrink-0">
        <NuxtLink to="/login">{{ t('explore.signInToAdd') }}</NuxtLink>
      </Button>
    </div>

    <ScrollArea orientation="horizontal" class="mb-6 w-full">
      <div
        class="flex w-max items-center gap-1.5 pb-2"
        :aria-label="t('explore.tagsAria')"
      >
        <button
          type="button"
          :aria-pressed="!tag"
          :class="chipClass(!tag)"
          @click="tag = null"
        >
          {{ t('explore.allFeeds') }}
        </button>
        <button
          v-for="entry in CATALOG_TAGS"
          :key="entry"
          type="button"
          :aria-pressed="tag === entry"
          :class="chipClass(tag === entry)"
          @click="tag = tag === entry ? null : entry"
        >
          {{ entry }}
        </button>
      </div>
    </ScrollArea>

    <div
      v-if="pending"
      class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
    >
      <Skeleton v-for="index in 8" :key="index" class="h-52 rounded-xl" />
    </div>

    <p
      v-else-if="error"
      class="rounded-xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground"
    >
      {{ t('explore.loadError') }}
      <Button variant="link" size="sm" class="px-1" @click="refresh()">
        {{ t('action.tryAgain') }}
      </Button>
    </p>

    <template v-else>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <article
          v-for="feed in visibleFeeds"
          :key="feed.url"
          class="flex flex-col rounded-xl border bg-card p-4"
        >
          <div class="flex items-start justify-between gap-3 border-b pb-3">
            <span class="font-display text-2xl leading-none font-medium">
              {{ initials(feed.title) }}
            </span>
            <span class="text-xs text-muted-foreground">{{ feed.tag }}</span>
          </div>

          <div class="mt-3">
            <h2 class="text-[15px] leading-snug font-medium">{{ feed.title }}</h2>
            <p class="mt-0.5 truncate text-xs text-muted-foreground">
              {{ hostOf(feed.url) }}
            </p>
            <p class="mt-2 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
              {{ feed.description }}
            </p>
          </div>

          <div class="mt-auto flex items-center justify-between gap-2 pt-4">
            <span class="text-xs text-muted-foreground tabular-nums">
              {{ format.number(feed.subscribers) }}
              {{ t(feed.subscribers === 1 ? 'explore.reader' : 'explore.readers') }}
            </span>
            <Button
              size="sm"
              :variant="feed.subscribed ? 'secondary' : 'default'"
              :disabled="feed.subscribed || adding === feed.url"
              :aria-label="
                feed.subscribed
                  ? t('explore.addedAria', { title: feed.title })
                  : t('explore.addAria', { title: feed.title })
              "
              @click="add(feed)"
            >
              <Loader2 v-if="adding === feed.url" class="animate-spin" />
              <Check v-else-if="feed.subscribed" />
              <Plus v-else />
              {{ feed.subscribed ? t('explore.added') : t('action.add') }}
            </Button>
          </div>
        </article>
      </div>

      <p
        v-if="!visibleFeeds.length"
        class="rounded-xl border bg-card px-4 py-8 text-center text-sm text-muted-foreground"
      >
        {{ t('explore.noMatches') }}
      </p>

      <section
        v-if="data?.popular?.length"
        class="mt-8 rounded-xl border bg-card"
      >
        <div class="border-b px-4 py-3.5">
          <h2 class="font-display text-lg leading-snug font-medium">
            {{ t('explore.popular') }}
          </h2>
          <p class="mt-0.5 text-[13px] text-muted-foreground">
            {{ t('explore.popularHint') }}
          </p>
        </div>
        <ul class="divide-y">
          <li
            v-for="feed in data.popular"
            :key="feed.url"
            class="flex items-center gap-3 px-4 py-3"
          >
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">
                {{ feed.title || hostOf(feed.url) }}
              </p>
              <p class="truncate text-xs text-muted-foreground">
                {{ hostOf(feed.url) }}
              </p>
            </div>
            <span class="shrink-0 text-xs text-muted-foreground tabular-nums">
              {{ format.number(feed.subscribers) }}
              {{ t(feed.subscribers === 1 ? 'explore.reader' : 'explore.readers') }}
            </span>
            <Button
              size="sm"
              :variant="feed.subscribed ? 'secondary' : 'outline'"
              :disabled="feed.subscribed || adding === feed.url"
              @click="add(feed)"
            >
              <Check v-if="feed.subscribed" />
              <Plus v-else />
              {{ feed.subscribed ? t('explore.added') : t('action.add') }}
            </Button>
          </li>
        </ul>
      </section>
    </template>

    <AppToast :message="notice?.message" :type="notice?.type" />
    <MobileNav active="explore" @search="focusSearch" />
  </div>
</template>
