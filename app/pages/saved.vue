<script setup>
import { onMounted, ref } from 'vue';
import { ArrowLeft, HardDriveDownload, Trash2, WifiOff } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { listLocalArticles, deleteLocalArticle } from '@/lib/local-db.js';

const { t, format } = useI18n();

useHead(() => ({ title: `${t('saved.title')} · Feedwire` }));
useSeoMeta({ robots: 'noindex,nofollow' });

const articles = ref([]);
const loading = ref(true);
const failure = ref(null);

async function load() {
  loading.value = true;
  failure.value = null;
  try {
    articles.value = await listLocalArticles();
  } catch (error) {
    failure.value = error.message;
  } finally {
    loading.value = false;
  }
}

async function remove(article) {
  await deleteLocalArticle(article.id).catch(() => {});
  articles.value = articles.value.filter((entry) => entry.id !== article.id);
}

function goSearch() {
  navigateTo('/reader');
}

onMounted(load);
</script>

<template>
  <div class="mx-auto max-w-[760px] px-4 py-6 pb-24 sm:px-6 lg:pb-8">
    <div class="mb-4 flex items-center justify-between gap-3">
      <Button variant="ghost" size="sm" as-child>
        <NuxtLink to="/reader">
          <ArrowLeft class="rtl:rotate-180" />
          {{ t('action.back') }}
        </NuxtLink>
      </Button>
    </div>

    <header class="mb-6 border-b pb-5">
      <h1 class="flex items-center gap-2.5 font-display text-3xl leading-tight font-medium">
        <HardDriveDownload class="size-5 text-primary" aria-hidden="true" />
        {{ t('saved.title') }}
      </h1>
      <p class="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {{ t('saved.subtitle') }}
      </p>
    </header>

    <div v-if="failure" class="rounded-lg border border-dashed px-4 py-5 text-sm">
      {{ failure }}
    </div>

    <div v-else-if="loading" class="space-y-2">
      <Skeleton v-for="n in 4" :key="n" class="h-16 w-full rounded-xl" />
    </div>

    <div
      v-else-if="!articles.length"
      class="flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-14 text-center"
    >
      <WifiOff class="size-6 text-muted-foreground" aria-hidden="true" />
      <h2 class="text-base font-medium">{{ t('saved.nothing') }}</h2>
      <p class="max-w-sm text-sm leading-relaxed text-muted-foreground">
        {{ t('saved.emptyText') }}
      </p>
    </div>

    <ul v-else class="space-y-2">
      <li
        v-for="article in articles"
        :key="article.id"
        class="flex items-start gap-2 rounded-xl border bg-card px-3 py-3"
      >
        <NuxtLink
          :to="`/item/${article.id}`"
          class="min-w-0 flex-1 rounded-md px-1 py-0.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
        >
          <p dir="auto" class="line-clamp-2 text-[15px] leading-snug font-medium">
            {{ article.title }}
          </p>
          <p
            class="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground"
          >
            <span class="max-w-[14rem] truncate">{{ article.feed_title }}</span>
            <span aria-hidden="true">·</span>
            <span>{{ t('saved.savedAgo', { time: format.timeAgo(article.savedAt) }) }}</span>
            <span v-if="article.translation?.text" class="text-primary">· فارسی</span>
          </p>
        </NuxtLink>
        <Button
          variant="ghost"
          size="icon-sm"
          :aria-label="t('saved.removeAria')"
          class="shrink-0 hover:text-destructive"
          @click="remove(article)"
        >
          <Trash2 />
        </Button>
      </li>
    </ul>

    <MobileNav active="offline" @search="goSearch" />
  </div>
</template>
