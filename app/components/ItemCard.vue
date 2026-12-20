<script>
const prefetched = new Set();
</script>

<script setup>
import { computed, onBeforeUnmount } from 'vue';
import {
  ArrowUpToLine,
  Bookmark,
  BookOpen,
  CircleCheck,
  CircleDot,
  Eye,
  Star,
} from '@lucide/vue';
import { hostOf } from '@/utils/format.js';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const props = defineProps({
  item: { type: Object, required: true },
  selected: { type: Boolean, default: false },
  readonly: { type: Boolean, default: false },
  categories: { type: Array, default: () => [] },
  markable: { type: Boolean, default: false },
});

const emit = defineEmits([
  'open',
  'read-here',
  'toggle-read',
  'toggle-favorite',
  'toggle-read-later',
  'mark-above',
]);

const { t, locale, format } = useI18n();
const { state: readerState } = useReader();

const meta = computed(() => ({
  host: hostOf(props.item.resolved_link || props.item.link),
  time: format.timeAgo(props.item.published_at || props.item.fetched_at),
}));

const categoryName = computed(() => {
  const cat = props.categories.find((entry) => entry.id === props.item.category);
  if (!cat) return props.item.category;
  return locale.value === 'fa' ? cat.fa || cat.label : cat.label;
});

let hoverTimer = null;

function prefetch(wait = false) {
  if (props.readonly || readerState.value.openMode !== 'internal') return;
  const id = props.item.id;
  if (prefetched.has(id)) return;
  prefetched.add(id);
  $fetch(`/api/items/${id}/content${wait ? '' : '?wait=0'}`).catch(() => {
    prefetched.delete(id);
  });
}

function hoverPrefetch(event) {
  if (event?.pointerType && event.pointerType !== 'mouse') return;
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => prefetch(false), 350);
}

function pressPrefetch(event) {
  if (event?.pointerType && event.pointerType !== 'mouse') return;
  prefetch(true);
}

function cancelPrefetch() {
  clearTimeout(hoverTimer);
}

onBeforeUnmount(cancelPrefetch);
</script>

<template>
  <article
    :data-item-id="item.id"
    :data-selected="selected || undefined"
    @pointerenter="hoverPrefetch"
    @pointerleave="cancelPrefetch"
    @pointerdown="pressPrefetch"
    :class="
      cn(
        'group relative flex items-start gap-3 border-b px-4 py-3 transition-colors duration-150 last:border-b-0',
        selected ? 'bg-secondary' : 'hover:bg-accent/60'
      )
    "
  >
    <span
      v-if="!readonly"
      :class="
        cn(
          'mt-1.5 h-4 w-0.5 shrink-0 rounded-full',
          item.is_read ? 'bg-transparent' : 'bg-primary'
        )
      "
      aria-hidden="true"
    />

    <div class="min-w-0 flex-1">
      <h3 class="m-0 text-[15px] leading-snug font-medium">
        <a
          dir="auto"
          :href="item.resolved_link || item.link || '#'"
          target="_blank"
          rel="noopener noreferrer"
          :class="
            cn(
              'rounded-sm outline-none transition-colors duration-150 hover:text-primary focus-visible:underline focus-visible:underline-offset-2',
              !readonly && item.is_read && 'font-normal text-muted-foreground'
            )
          "
          @click.prevent="emit('open', item)"
          @focus="prefetch(false)"
          >{{ item.title }}</a
        >
      </h3>

      <p
        v-if="item.summary"
        dir="auto"
        class="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground"
      >
        {{ item.summary }}
      </p>

      <div
        class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground"
      >
        <span v-if="item.category && item.category !== 'other'">
          {{ categoryName }}
        </span>
        <span v-if="item.feed_title" class="max-w-[16rem] truncate">
          {{ item.feed_title }}
        </span>
        <span v-if="item.author" class="max-w-[12rem] truncate">
          {{ item.author }}
        </span>
        <span v-if="meta.host" class="hidden sm:inline">{{ meta.host }}</span>
        <span>{{ meta.time }}</span>
        <span
          v-if="item.reader_count"
          class="inline-flex items-center gap-1"
          :title="t('item.readersTitle', { count: format.number(item.reader_count) })"
        >
          <Eye class="size-3.5" aria-hidden="true" />
          <span class="tabular-nums">{{ format.number(item.reader_count) }}</span>
        </span>
        <span
          v-if="item.like_count"
          class="inline-flex items-center gap-1"
          :title="t('item.likesTitle', { count: format.number(item.like_count) })"
        >
          <Star class="size-3.5" aria-hidden="true" />
          <span class="tabular-nums">{{ format.number(item.like_count) }}</span>
        </span>
        <a
          v-if="item.comments_url"
          :href="item.comments_url"
          target="_blank"
          rel="noopener noreferrer"
          class="underline decoration-border underline-offset-2 outline-none transition-colors hover:text-foreground focus-visible:text-foreground"
          >{{ t('item.discussion') }}</a
        >
      </div>
    </div>

    <div
      class="flex shrink-0 items-center gap-0.5 self-start transition-opacity duration-150 [@media(hover:hover)]:lg:opacity-0 [@media(hover:hover)]:lg:group-hover:opacity-100 [@media(hover:hover)]:lg:group-focus-within:opacity-100"
      :class="(item.is_favorite || selected) && '[@media(hover:hover)]:lg:opacity-100'"
    >
      <Tooltip>
        <TooltipTrigger as-child>
          <Button
            variant="ghost"
            size="icon-sm"
            class="size-8"
            :aria-label="t('item.readHere')"
            @click="emit('read-here', item)"
          >
            <BookOpen />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{{ t('item.readHere') }}</TooltipContent>
      </Tooltip>

      <Tooltip v-if="!readonly">
        <TooltipTrigger as-child>
          <Button
            variant="ghost"
            size="icon-sm"
            class="size-8"
            :aria-label="item.is_read_later ? t('item.removeReadLater') : t('item.readLater')"
            :aria-pressed="!!item.is_read_later"
            :class="item.is_read_later && 'text-primary'"
            @click="emit('toggle-read-later', item)"
          >
            <Bookmark :class="item.is_read_later && 'fill-current'" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {{ item.is_read_later ? t('item.removeReadLater') : t('item.readLater') }}
        </TooltipContent>
      </Tooltip>

      <Tooltip v-if="!readonly">
        <TooltipTrigger as-child>
          <Button
            variant="ghost"
            size="icon-sm"
            class="size-8"
            :aria-label="item.is_favorite ? t('item.removeFavorite') : t('item.addFavorite')"
            :aria-pressed="!!item.is_favorite"
            :class="item.is_favorite && 'text-primary'"
            @click="emit('toggle-favorite', item)"
          >
            <Star :class="item.is_favorite && 'fill-current'" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {{ item.is_favorite ? t('item.removeFavorite') : t('item.addFavorite') }}
        </TooltipContent>
      </Tooltip>

      <Tooltip v-if="!readonly">
        <TooltipTrigger as-child>
          <Button
            variant="ghost"
            size="icon-sm"
            class="size-8"
            :aria-label="item.is_read ? t('item.markUnread') : t('item.markRead')"
            @click="emit('toggle-read', item)"
          >
            <CircleCheck v-if="item.is_read" />
            <CircleDot v-else />
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {{ item.is_read ? t('item.markUnread') : t('item.markRead') }}
        </TooltipContent>
      </Tooltip>

      <Tooltip v-if="!readonly && markable">
        <TooltipTrigger as-child>
          <Button
            variant="ghost"
            size="icon-sm"
            class="size-8"
            :aria-label="t('item.markAbove')"
            @click="emit('mark-above', item)"
          >
            <ArrowUpToLine />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{{ t('item.markAbove') }}</TooltipContent>
      </Tooltip>
    </div>
  </article>
</template>
