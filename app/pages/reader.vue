<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Loader2, RefreshCw, Search } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

definePageMeta({ middleware: 'auth' });
useSeoMeta({ robots: 'noindex,nofollow' });
useHead({ title: 'Reader · Feedwire' });

const {
  state,
  viewTitle,
  loadFeeds,
  loadItems,
  loadCategories,
  startIndexPolling,
  stopIndexPolling,
  setMode,
  setQuery,
  loadOpenMode,
  toggleRead,
  toggleFavorite,
  toggleReadLater,
  loadTags,
  openItem,
  readHere,
  refreshAll,
  markAllRead,
  markAboveRead,
} = useReader();

const { t, format } = useI18n();
const route = useRoute();

const search = ref(null);
const searchInputText = ref(state.value.query);
let searchTimer = null;

watch(
  () => state.value.query,
  (value) => {
    if (searchInputText.value !== value) searchInputText.value = value;
  }
);

const modes = [
  { id: 'hybrid', label: 'mode.hybrid' },
  { id: 'keyword', label: 'mode.keyword' },
  { id: 'semantic', label: 'mode.semantic' },
];

const shortcuts = computed(() => [
  { keys: ['j', 'k'], label: t('reader.shortcutNavigate') },
  { keys: ['o'], label: t('reader.shortcutOpen') },
  { keys: ['m'], label: t('reader.shortcutRead') },
  { keys: ['f'], label: t('reader.shortcutFavorite') },
  { keys: ['r'], label: t('reader.shortcutRefresh') },
  { keys: ['/'], label: t('reader.shortcutSearch') },
]);

function onSearchInput(event) {
  const value = event.target.value;
  searchInputText.value = value;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => setQuery(value.trim()), 250);
}

function clearSearch() {
  searchInputText.value = '';
  clearTimeout(searchTimer);
  setQuery('');
}

function focusSearch() {
  search.value?.$el?.focus();
}

async function select(index) {
  const item = state.value.items[index];
  if (!item) return;
  state.value.selectedId = item.id;
  await nextTick();
  document
    .querySelector(`[data-item-id="${item.id}"]`)
    ?.scrollIntoView({ block: 'nearest' });
}

function selectedItem() {
  return state.value.items.find((item) => item.id === state.value.selectedId) ?? null;
}

function onKeydown(event) {
  const target = event.target;
  if (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  ) {
    if (event.key === 'Escape') target.blur();
    return;
  }
  if (event.metaKey || event.ctrlKey || event.altKey) return;

  const index = state.value.items.findIndex(
    (item) => item.id === state.value.selectedId
  );
  const current = selectedItem();

  switch (event.key) {
    case 'j':
      event.preventDefault();
      select(Math.min(index + 1, state.value.items.length - 1));
      break;
    case 'k':
      event.preventDefault();
      select(index <= 0 ? 0 : index - 1);
      break;
    case 'o':
      if (current) openItem(current);
      break;
    case 'm':
      if (current) toggleRead(current);
      break;
    case 'f':
      if (current) toggleFavorite(current);
      break;
    case 'r':
      refreshAll();
      break;
    case '/':
      event.preventDefault();
      focusSearch();
      break;
    default:
      break;
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown);
  loadOpenMode();
  const initialQuery = String(route.query.q ?? '').trim();
  const initialView = String(route.query.view ?? '').trim();
  if (['all', 'unread', 'favorite', 'readlater'].includes(initialView)) {
    state.value.view = { kind: initialView, feedId: null };
  }
  if (initialQuery) {
    state.value.query = initialQuery;
    searchInputText.value = initialQuery;
  }
  try {
    await loadFeeds();
  } catch (error) {
    state.value.error = error?.data?.error ?? error.message;
  }
  loadCategories();
  loadTags();
  startIndexPolling();
  await loadItems();
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  clearTimeout(searchTimer);
  stopIndexPolling();
});
</script>

<template>
  <div
    class="mx-auto grid max-w-[1200px] grid-cols-1 items-start gap-6 px-4 pt-6 pb-24 sm:px-6 lg:grid-cols-[256px_minmax(0,1fr)] lg:gap-8 lg:pb-8"
  >
    <Sidebar />

    <main class="min-w-0">
      <div class="mb-4 flex items-center gap-2 lg:hidden">
        <FiltersDialog />
        <FeedPicker class="min-w-0 flex-1" />
        <Button
          variant="outline"
          size="icon"
          class="shrink-0"
          :disabled="state.refreshing"
          :aria-label="t('action.refreshAll')"
          @click="refreshAll"
        >
          <RefreshCw :class="cn(state.refreshing && 'animate-spin')" />
        </Button>
      </div>

      <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div class="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 class="font-display text-2xl leading-tight font-medium sm:text-[28px]">
            {{ viewTitle }}
          </h1>
          <span class="text-[13px] text-muted-foreground tabular-nums">
            {{ t('reader.shownCount', { count: format.number(state.items.length) }) }}
          </span>
          <span
            v-if="state.index.pending"
            class="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground"
            :title="`${state.index.model} · dot-product index`"
          >
            <Loader2 class="size-3.5 animate-spin" aria-hidden="true" />
            {{
              t('reader.indexingCount', {
                done: format.number(state.index.embedded),
                total: format.number(state.index.total),
              })
            }}
          </span>
        </div>

        <div class="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
          <ToggleGroup
            v-if="state.query"
            :model-value="state.mode"
            type="single"
            :aria-label="t('reader.searchMode')"
            @update:model-value="(value) => value && setMode(value)"
          >
            <ToggleGroupItem
              v-for="mode in modes"
              :key="mode.id"
              :value="mode.id"
              class="h-9 text-xs"
            >
              {{ t(mode.label) }}
            </ToggleGroupItem>
          </ToggleGroup>

          <div
            class="relative flex min-w-0 flex-1 basis-full items-center sm:basis-auto sm:flex-none"
          >
            <Search
              class="pointer-events-none absolute start-3 size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              ref="search"
              v-model="searchInputText"
              type="search"
              :aria-label="t('reader.searchItems')"
              :placeholder="t('reader.searchItems')"
              class="ps-9 pe-9 sm:w-56"
              @input="onSearchInput"
              @keydown.esc="clearSearch"
            />
            <kbd
              class="pointer-events-none absolute end-2.5 hidden h-5 min-w-5 place-items-center rounded border bg-muted px-1 text-xs text-muted-foreground sm:grid"
              aria-hidden="true"
              >/</kbd
            >
          </div>

          <Button variant="outline" class="shrink-0" @click="markAllRead">
            <span class="hidden sm:inline">{{ t('action.markAllRead') }}</span>
            <span class="sm:hidden">{{ t('action.readAll') }}</span>
          </Button>

          <Button
            variant="outline"
            class="hidden shrink-0 lg:inline-flex"
            :disabled="state.refreshing"
            :aria-label="t('action.refreshAll')"
            @click="refreshAll"
          >
            <RefreshCw :class="cn(state.refreshing && 'animate-spin')" />
            <span class="hidden xl:inline">
              {{ state.refreshing ? t('action.refreshing') : t('action.refresh') }}
            </span>
          </Button>
        </div>
      </div>

      <ItemList
        :items="state.items"
        :loading="state.loading"
        :error="state.error"
        :has-more="state.hasMore"
        :categories="state.categories"
        :selected-id="state.selectedId"
        :empty-title="state.query ? t('reader.noMatches') : t('reader.nothingHere')"
        :empty-text="state.query ? t('reader.noMatchText') : t('reader.emptyText')"
        @load-more="loadItems({ append: true })"
        @open="openItem"
        @read-here="readHere"
        @toggle-read="toggleRead"
        @toggle-favorite="toggleFavorite"
        @toggle-read-later="toggleReadLater"
        @mark-above="markAboveRead"
      />

      <p
        class="mt-5 hidden flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted-foreground lg:flex"
      >
        <template v-for="(entry, index) in shortcuts" :key="entry.label">
          <span class="inline-flex items-center gap-1.5">
            <kbd
              v-for="key in entry.keys"
              :key="key"
              class="inline-grid h-5 min-w-5 place-items-center rounded border bg-card px-1 text-xs text-muted-foreground"
              >{{ key }}</kbd
            >
            {{ entry.label }}
          </span>
          <span v-if="index < shortcuts.length - 1" class="text-muted-foreground/40">·</span>
        </template>
      </p>
    </main>

    <AddFeedDialog mode="fab" />
    <MobileNav active="reader" @search="focusSearch" />
    <AppToast :message="state.toast?.message" :type="state.toast?.type" />
  </div>
</template>
