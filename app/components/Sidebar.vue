<script setup>
import { computed, ref } from 'vue';
import {
  Bookmark,
  CircleDot,
  Compass,
  Rss,
  Search,
  Settings,
  Star,
  Tag,
} from '@lucide/vue';
import { Input } from '@/components/ui/input';
import { categoryDot } from '@/lib/categories.js';
import { hostOf } from '@/utils/format.js';
import { cn } from '@/lib/utils';

const { state, setCategory, setView, setTag } = useReader();
const { t, locale, format } = useI18n();

const topicQuery = ref('');
const feedQuery = ref('');

const visibleFeeds = computed(() => {
  const q = feedQuery.value.trim().toLowerCase();
  if (!q) return state.value.feeds;
  return state.value.feeds.filter((feed) =>
    `${feed.title ?? ''} ${hostOf(feed.url)}`.toLowerCase().includes(q)
  );
});

const visibleCategories = computed(() => {
  const q = topicQuery.value.trim().toLowerCase();
  return state.value.categories.filter(
    (category) =>
      (category.count || state.value.category === category.id) &&
      (!q || `${category.label} ${category.fa ?? ''}`.toLowerCase().includes(q))
  );
});

const views = computed(() => [
  { kind: 'all', label: t('view.allItems'), icon: Rss, count: null },
  { kind: 'unread', label: t('view.unread'), icon: CircleDot, count: state.value.stats.unread },
  { kind: 'favorite', label: t('view.favorites'), icon: Star, count: state.value.stats.favorites },
  { kind: 'readlater', label: t('view.readLater'), icon: Bookmark, count: state.value.stats.read_later },
]);

function rowClass(active) {
  return cn(
    'relative flex min-h-9 w-full items-center gap-2 rounded-md ps-6 pe-3 py-2 text-start text-sm outline-none transition-colors duration-150 focus-visible:ring-[3px] focus-visible:ring-ring/40',
    active
      ? "bg-secondary font-medium text-foreground before:absolute before:start-2 before:top-1/2 before:h-0.5 before:w-2 before:-translate-y-1/2 before:bg-primary before:content-['']"
      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
  );
}
</script>

<template>
  <aside
    class="sticky top-20 hidden max-h-[calc(100dvh-96px)] flex-col gap-6 overflow-y-auto pe-2 pb-4 lg:flex"
  >
    <div class="flex flex-col gap-2">
      <FiltersDialog class="w-full justify-start" />
      <AddFeedDialog class="w-full justify-start" />
    </div>

    <nav :aria-label="t('sidebar.views')">
      <p class="mb-2 px-3 text-[13px] font-medium text-muted-foreground">
        {{ t('sidebar.views') }}
      </p>
      <ul class="flex flex-col gap-0.5">
        <li v-for="view in views" :key="view.kind">
          <button
            type="button"
            :aria-pressed="state.view.kind === view.kind"
            :class="rowClass(state.view.kind === view.kind && !state.tag)"
            @click="setView(view.kind)"
          >
            <component
              :is="view.icon"
              class="size-4 shrink-0"
              aria-hidden="true"
            />
            <span class="truncate">{{ view.label }}</span>
            <span
              v-if="view.count"
              class="ms-auto shrink-0 text-xs text-muted-foreground tabular-nums"
            >
              {{ format.number(view.count > 999 ? 999 : view.count) }}
            </span>
          </button>
        </li>
      </ul>
    </nav>

    <div>
      <p class="mb-2 px-3 text-[13px] font-medium text-muted-foreground">
        {{ t('sidebar.feeds') }}
      </p>
      <div class="relative mb-2 flex items-center">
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
      <ul v-if="state.feeds.length" class="flex flex-col gap-0.5">
        <li v-for="feed in visibleFeeds" :key="feed.id">
          <button
            type="button"
            :title="feed.title || feed.url"
            :aria-pressed="
              state.view.kind === 'feed' && state.view.feedId === feed.id && !state.tag
            "
            :class="rowClass(state.view.kind === 'feed' && state.view.feedId === feed.id && !state.tag)"
            @click="setView('feed', feed.id)"
          >
            <span class="size-1.5 shrink-0 rounded-full bg-muted-foreground/40" aria-hidden="true" />
            <span class="truncate">{{ feed.title || hostOf(feed.url) }}</span>
            <span
              v-if="feed.unread_count"
              class="ms-auto shrink-0 text-xs text-muted-foreground tabular-nums"
            >
              {{ format.number(feed.unread_count > 999 ? 999 : feed.unread_count) }}
            </span>
          </button>
        </li>
        <li
          v-if="!visibleFeeds.length"
          class="px-3 py-2 text-[13px] text-muted-foreground"
        >
          {{ t('sidebar.noFeedsMatch') }}
        </li>
      </ul>
      <p v-else class="px-3 py-2 text-[13px] text-muted-foreground">
        {{ t('sidebar.noFeedsYet') }}
      </p>
    </div>

    <div>
      <p class="mb-2 px-3 text-[13px] font-medium text-muted-foreground">
        {{ t('sidebar.topics') }}
      </p>
      <div class="relative mb-2 flex items-center">
        <Search
          class="pointer-events-none absolute start-2.5 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          v-model="topicQuery"
          type="search"
          :placeholder="t('sidebar.searchTopics')"
          :aria-label="t('sidebar.searchTopics')"
          class="h-9 ps-8 text-sm"
        />
      </div>
      <ul v-if="visibleCategories.length" class="flex flex-col gap-0.5">
        <li>
          <button
            type="button"
            :aria-pressed="!state.category"
            :class="rowClass(!state.category)"
            @click="setCategory(null)"
          >
            <span class="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            <span class="truncate">{{ t('view.allTopics') }}</span>
          </button>
        </li>
        <li v-for="category in visibleCategories" :key="category.id">
          <button
            type="button"
            :title="locale === 'fa' ? category.label : category.fa"
            :aria-pressed="state.category === category.id"
            :class="rowClass(state.category === category.id)"
            @click="setCategory(category.id)"
          >
            <span
              :class="cn('size-1.5 rounded-full', categoryDot(category.id))"
              aria-hidden="true"
            />
            <span class="truncate">
              {{ locale === 'fa' ? category.fa || category.label : category.label }}
            </span>
            <span class="ms-auto text-xs text-muted-foreground tabular-nums">
              {{ format.number(category.count) }}
            </span>
          </button>
        </li>
      </ul>
      <p v-else class="px-3 py-2 text-[13px] text-muted-foreground">
        {{ t('sidebar.noTopicsMatch') }}
      </p>
    </div>

    <div v-if="state.tags.length">
      <p class="mb-2 px-3 text-[13px] font-medium text-muted-foreground">
        {{ t('sidebar.tags') }}
      </p>
      <ul class="flex flex-col gap-0.5">
        <li v-for="entry in state.tags" :key="entry.tag">
          <button
            type="button"
            :aria-pressed="state.tag === entry.tag"
            :class="rowClass(state.tag === entry.tag)"
            @click="setTag(entry.tag)"
          >
            <Tag class="size-4 shrink-0" aria-hidden="true" />
            <span class="truncate">{{ entry.tag }}</span>
            <span class="ms-auto text-xs text-muted-foreground tabular-nums">
              {{ format.number(entry.count) }}
            </span>
          </button>
        </li>
      </ul>
    </div>

    <div class="mt-auto flex flex-col gap-0.5 border-t pt-4">
      <NuxtLink
        to="/explore"
        :class="rowClass(false)"
      >
        <Compass class="size-4 shrink-0" aria-hidden="true" />
        {{ t('sidebar.exploreFeeds') }}
      </NuxtLink>
      <NuxtLink to="/settings" :class="rowClass(false)">
        <Settings class="size-4 shrink-0" aria-hidden="true" />
        {{ t('nav.settings') }}
      </NuxtLink>
    </div>
  </aside>
</template>
