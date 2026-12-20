<script setup>
import { computed, onMounted, watch } from 'vue';
import {
  Compass,
  HardDriveDownload,
  Layers,
  Search,
  Settings,
} from '@lucide/vue';
import { cn } from '@/lib/utils';

const props = defineProps({
  active: { type: String, default: 'reader' },
});

const emit = defineEmits(['search']);

const { user } = useAuth();
const { t, format } = useI18n();

const { state, loadFeeds } = useReader();
const unread = computed(() => state.value.stats?.unread ?? 0);

onMounted(() => {
  if (user.value && !state.value.stats?.total) loadFeeds().catch(() => {});
});

watch(
  unread,
  (value) => {
    if (import.meta.server || !('setAppBadge' in navigator)) return;
    if (value > 0) navigator.setAppBadge(value).catch(() => {});
    else navigator.clearAppBadge?.().catch(() => {});
  },
  { immediate: true }
);

function itemClass(isActive) {
  return cn(
    'relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-xs leading-none outline-none transition-colors duration-150 focus-visible:ring-[3px] focus-visible:ring-ring/40',
    isActive
      ? "text-foreground before:absolute before:top-0 before:h-0.5 before:w-4 before:bg-primary before:content-['']"
      : 'text-muted-foreground hover:text-foreground'
  );
}
</script>

<template>
  <nav
    class="fixed inset-x-0 bottom-0 z-30 border-t bg-background pb-[env(safe-area-inset-bottom)] print:hidden lg:hidden"
    :aria-label="t('nav.mobile')"
  >
    <div class="mx-auto grid max-w-lg grid-cols-5 px-1">
      <NuxtLink
        to="/reader"
        :class="itemClass(props.active === 'reader')"
        :aria-current="props.active === 'reader' ? 'page' : undefined"
      >
        <Layers class="size-[18px]" aria-hidden="true" />
        <span>{{ t('nav.reader') }}</span>
        <span
          v-if="unread"
          class="absolute end-1.5 top-1.5 text-xs leading-none font-medium text-primary tabular-nums"
        >
          {{ unread > 99 ? format.number(99) + '+' : format.number(unread) }}
        </span>
      </NuxtLink>
      <NuxtLink
        to="/explore"
        :class="itemClass(props.active === 'explore')"
        :aria-current="props.active === 'explore' ? 'page' : undefined"
      >
        <Compass class="size-[18px]" aria-hidden="true" />
        <span>{{ t('nav.explore') }}</span>
      </NuxtLink>
      <button
        type="button"
        :class="itemClass(false)"
        :aria-label="t('nav.search')"
        @click="emit('search')"
      >
        <Search class="size-[18px]" aria-hidden="true" />
        <span>{{ t('nav.search') }}</span>
      </button>
      <NuxtLink
        to="/saved"
        :class="itemClass(props.active === 'offline')"
        :aria-current="props.active === 'offline' ? 'page' : undefined"
      >
        <HardDriveDownload class="size-[18px]" aria-hidden="true" />
        <span>{{ t('nav.offline') }}</span>
      </NuxtLink>
      <NuxtLink
        to="/settings"
        :class="itemClass(props.active === 'settings')"
        :aria-current="props.active === 'settings' ? 'page' : undefined"
      >
        <Settings class="size-[18px]" aria-hidden="true" />
        <span>{{ t('nav.settings') }}</span>
      </NuxtLink>
    </div>
  </nav>
</template>
