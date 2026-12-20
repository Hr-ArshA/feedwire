<script setup>
import { ArrowRight } from '@lucide/vue';
import { Button } from '@/components/ui/button';

const { user } = useAuth();
const { t, format } = useI18n();
const config = useRuntimeConfig();
const siteUrl = String(config.public.siteUrl || '').replace(/\/+$/, '');
const today = useState('feedwire:today', () => new Date().toISOString());

useSeoMeta({
  description:
    'The live Hacker News front page, categorised and searchable. Sign in to add your own RSS feeds, keep read state and read offline.',
  ogType: 'website',
  ogSiteName: 'Feedwire',
  ogTitle: 'Feedwire · Hacker News and your own feeds',
  ogDescription:
    'Read Hacker News and your own RSS feeds in one clean, bilingual reader.',
  ogUrl: `${siteUrl}/`,
  twitterCard: 'summary_large_image',
  twitterTitle: 'Feedwire · Hacker News and your own feeds',
  twitterDescription:
    'Read Hacker News and your own RSS feeds in one clean, bilingual reader.',
});

useHead({
  title: 'Feedwire · Hacker News and your own feeds',
  link: [{ rel: 'canonical', href: `${siteUrl}/` }],
});

const {
  state,
  loadItems,
  loadCategories,
  openItem,
  readHere,
  loadOpenMode,
} = useReader('public');

definePageMeta({ middleware: 'home-redirect' });

onMounted(async () => {
  loadOpenMode();
  await Promise.all([loadItems(), loadCategories()]);
});
</script>

<template>
  <div class="mx-auto max-w-[1200px] px-4 py-8 pb-24 sm:px-6 sm:py-10">
    <header class="mb-8 border-b pb-6">
      <div
        class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-muted-foreground"
      >
        <span class="inline-flex items-center gap-2 text-foreground">
          <span class="h-0.5 w-2 bg-primary" aria-hidden="true" />
          Feedwire
        </span>
        <span aria-hidden="true">·</span>
        <span>{{ format.longDate(today) }}</span>
        <span aria-hidden="true">·</span>
        <span>{{ t('home.meta') }}</span>
      </div>

      <h1
        class="mt-4 max-w-3xl font-display text-3xl leading-tight font-medium sm:text-4xl"
      >
        {{ t('home.title') }}
      </h1>
      <p class="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
        {{ t('home.description') }}
      </p>

      <div v-if="!user" class="mt-5 flex flex-wrap items-center gap-2">
        <Button as-child>
          <NuxtLink to="/register">
            {{ t('home.createAccount') }}
            <ArrowRight class="rtl:rotate-180" />
          </NuxtLink>
        </Button>
        <Button variant="outline" as-child>
          <NuxtLink to="/login">{{ t('home.signIn') }}</NuxtLink>
        </Button>
      </div>
      <div v-else class="mt-5">
        <Button as-child>
          <NuxtLink to="/reader">
            {{ t('home.openReader') }}
            <ArrowRight class="rtl:rotate-180" />
          </NuxtLink>
        </Button>
      </div>
    </header>

    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 class="font-display text-xl leading-snug font-medium">
          {{ t('home.latest') }}
        </h2>
        <span class="text-[13px] text-muted-foreground tabular-nums">
          {{ t('home.items', { count: format.number(state.total) }) }}
        </span>
      </div>
      <FiltersDialog reader-key="public" class="shrink-0" />
    </div>

    <ItemList
      :items="state.items"
      :loading="state.loading"
      :error="state.error"
      :has-more="state.hasMore"
      :categories="state.categories"
      readonly
      :empty-title="t('home.emptyTitle')"
      :empty-text="t('home.emptyText')"
      @load-more="loadItems({ append: true })"
      @open="openItem"
      @read-here="readHere"
    />

    <p class="mt-6 text-center text-[13px] text-muted-foreground">
      {{ t('home.footer') }}
    </p>

    <AppToast :message="state.toast?.message" :type="state.toast?.type" />
  </div>
</template>
