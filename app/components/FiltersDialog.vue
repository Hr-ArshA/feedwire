<script setup>
import { computed, ref } from 'vue';
import { Search, SlidersHorizontal } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { categoryActive, categoryDot } from '@/lib/categories.js';
import { cn } from '@/lib/utils';

const props = defineProps({
  class: { type: null, default: '' },
  readerKey: { type: String, default: 'reader' },
});

const { state, publicMode, setView, setOpenMode, setCategory } = useReader(
  props.readerKey
);
const { t, locale } = useI18n();

const topicQuery = ref('');

const visibleCategories = computed(() => {
  const q = topicQuery.value.trim().toLowerCase();
  return state.value.categories.filter(
    (category) =>
      (category.count || state.value.category === category.id) &&
      (!q || `${category.label} ${category.fa ?? ''}`.toLowerCase().includes(q))
  );
});

const views = computed(() => [
  { id: 'all', label: t('view.allItems') },
  { id: 'unread', label: t('view.unread') },
  { id: 'favorite', label: t('view.favorites') },
  { id: 'readlater', label: t('view.readLater') },
]);

const isFiltered = computed(
  () =>
    state.value.view.kind !== 'all' ||
    state.value.openMode === 'external' ||
    Boolean(state.value.category)
);
</script>

<template>
  <Dialog>
    <DialogTrigger as-child>
      <Button variant="outline" :class="cn('justify-start', props.class)">
        <SlidersHorizontal />
        {{ t('filters.title') }}
        <span
          v-if="isFiltered"
          class="ms-auto size-1.5 rounded-full bg-primary"
          aria-hidden="true"
        />
      </Button>
    </DialogTrigger>

    <DialogContent>
      <DialogHeader>
        <DialogTitle>{{ t('filters.title') }}</DialogTitle>
        <DialogDescription>
          {{ t('filters.description') }}
        </DialogDescription>
      </DialogHeader>

      <div class="space-y-5">
        <div v-if="!publicMode" class="space-y-2">
          <p
            class="text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase"
          >
            {{ t('filters.show') }}
          </p>
          <ToggleGroup
            :model-value="state.view.kind"
            type="single"
            class="w-full"
            :aria-label="t('filters.show')"
            @update:model-value="(value) => value && setView(value)"
          >
            <ToggleGroupItem
              v-for="view in views"
              :key="view.id"
              :value="view.id"
              class="flex-1"
            >
              {{ view.label }}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div class="space-y-2">
          <p
            class="text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase"
          >
            {{ t('sidebar.topics') }}
          </p>
          <div class="relative flex items-center">
            <Search
              class="pointer-events-none absolute start-2.5 size-3.5 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              v-model="topicQuery"
              type="search"
              :placeholder="t('sidebar.searchTopics')"
              :aria-label="t('sidebar.searchTopics')"
              class="h-8 ps-8 text-sm"
            />
          </div>

          <ScrollArea class="max-h-52">
            <div class="flex flex-wrap gap-1.5 pe-2">
              <button
                type="button"
                :aria-pressed="!state.category"
                :class="
                  cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/40',
                    !state.category
                      ? 'border-primary bg-primary/12 text-primary'
                      : 'border-border bg-card text-muted-foreground hover:border-ring/60 hover:text-foreground'
                  )
                "
                @click="setCategory(null)"
              >
                <span class="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                {{ t('view.allTopics') }}
              </button>

              <button
                v-for="category in visibleCategories"
                :key="category.id"
                type="button"
                :title="locale === 'fa' ? category.label : category.fa"
                :aria-pressed="state.category === category.id"
                :class="
                  cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/40',
                    state.category === category.id
                      ? categoryActive(category.id)
                      : 'border-border bg-card text-muted-foreground hover:border-ring/60 hover:text-foreground'
                  )
                "
                @click="setCategory(category.id)"
              >
                <span
                  :class="cn('size-1.5 rounded-full', categoryDot(category.id))"
                  aria-hidden="true"
                />
                {{ locale === 'fa' ? (category.fa || category.label) : category.label }}
                <span class="tabular-nums opacity-60">{{ category.count }}</span>
              </button>
            </div>
          </ScrollArea>

          <p
            v-if="!visibleCategories.length"
            class="text-xs text-muted-foreground"
          >
            {{ t('sidebar.noTopicsMatch') }}
          </p>
        </div>

        <div class="space-y-2">
          <p
            class="text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase"
          >
            {{ t('filters.openIn') }}
          </p>
          <ToggleGroup
            :model-value="state.openMode"
            type="single"
            class="w-full"
            :aria-label="t('filters.openIn')"
            @update:model-value="(value) => value && setOpenMode(value)"
          >
            <ToggleGroupItem value="internal" class="flex-1">
              {{ t('filters.readHere') }}
            </ToggleGroupItem>
            <ToggleGroupItem value="external" class="flex-1">
              {{ t('filters.originalSite') }}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      <DialogFooter>
        <DialogClose as-child>
          <Button variant="outline" class="w-full sm:w-auto">{{ t('action.done') }}</Button>
        </DialogClose>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
