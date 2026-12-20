<script setup>
import { computed, onMounted } from 'vue';
import { ArrowLeft, Printer } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { hostOf } from '@/utils/format.js';

const { t, format } = useI18n();
const route = useRoute();
useSeoMeta({ robots: 'noindex,nofollow' });
const itemId = Number(route.params.id);
const requestFetch = useRequestFetch();
const lang = String(route.query.lang ?? '').trim().toLowerCase();

const { data: article, error } = await useAsyncData(`print:${itemId}`, () =>
  requestFetch(`/api/items/${itemId}/content`)
);

const { data: translation } = await useAsyncData(
  `print:${itemId}:${lang || 'src'}`,
  () =>
    lang
      ? requestFetch(`/api/items/${itemId}/translation?lang=${lang}`)
      : Promise.resolve(null),
  { server: Boolean(lang) }
);

const paragraphs = computed(() =>
  String(translation.value?.translation?.text ?? '')
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
);

const failure = computed(() => {
  if (lang) {
    if (paragraphs.value.length) return null;
    return t('print.notAvailable');
  }
  if (article.value?.html) return null;
  return (
    error.value?.data?.error ??
    error.value?.message ??
    article.value?.error ??
    t('print.noContent')
  );
});

const meta = computed(() => {
  if (!article.value) return '';
  return [
    article.value.feed_title,
    article.value.author,
    hostOf(article.value.link),
    format.timeAgo(article.value.published_at || article.value.fetched_at),
  ]
    .filter(Boolean)
    .join(' · ');
});

useHead(() => ({
  title: article.value?.title
    ? `${article.value.title}${lang ? ' (فارسی)' : ''} · Feedwire`
    : 'Print · Feedwire',
}));

function printPage() {
  window.print();
}

onMounted(() => {
  if (!route.query.auto) return;
  const pending = Array.from(document.images).filter((image) => !image.complete);
  const ready = pending.length
    ? Promise.all(
        pending.map(
          (image) =>
            new Promise((resolve) => {
              image.addEventListener('load', resolve, { once: true });
              image.addEventListener('error', resolve, { once: true });
            })
        )
      )
    : Promise.resolve();
  ready.then(() => setTimeout(() => window.print(), 350));
});
</script>

<template>
  <div
    class="mx-auto max-w-[760px] px-4 py-6 text-foreground sm:px-6 print:max-w-none print:px-0 print:py-0 print:text-black"
  >
    <div class="mb-5 flex items-center justify-between gap-3 print:hidden">
      <Button variant="ghost" size="sm" as-child>
        <NuxtLink :to="`/item/${itemId}`">
          <ArrowLeft class="rtl:rotate-180" />
          {{ t('print.back') }}
        </NuxtLink>
      </Button>
      <Button variant="outline" size="sm" @click="printPage">
        <Printer />
        {{ t('print.print') }}
      </Button>
    </div>

    <div
      v-if="failure"
      class="rounded-lg border border-dashed px-5 py-6 text-sm text-muted-foreground print:border-0 print:px-0"
    >
      {{ failure }}
    </div>

    <article v-else-if="article && lang && paragraphs.length" class="print:text-black" dir="rtl">
      <h1 class="font-display text-3xl leading-snug font-medium print:text-2xl">
        {{ translation?.translation?.title || article.title }}
      </h1>
      <p class="mt-2 mb-6 text-xs text-muted-foreground print:text-black">
        {{ t('print.note') }}
      </p>

      <div class="text-base leading-8">
        <p v-for="(part, index) in paragraphs" :key="index" class="my-3">
          {{ part }}
        </p>
      </div>

      <p
        v-if="article.link"
        class="mt-8 border-t pt-4 text-xs break-all text-muted-foreground print:text-black"
      >
        {{ t('print.source') }}
        <a :href="article.link" class="underline underline-offset-2">
          {{ article.link }}
        </a>
      </p>
    </article>

    <article v-else-if="article" class="print:text-black">
      <h1 dir="auto" class="font-display text-3xl leading-snug font-medium print:text-2xl">
        {{ article.title }}
      </h1>
      <p class="mt-2 mb-6 text-xs text-muted-foreground print:text-black">
        {{ meta }}
      </p>

      <div
        dir="auto"
        class="text-base leading-7 [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:my-5 [&_blockquote]:border-s-2 [&_blockquote]:border-primary/40 [&_blockquote]:ps-4 [&_blockquote]:text-muted-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[0.9em] [&_figcaption]:mt-2 [&_figcaption]:text-center [&_figcaption]:text-xs [&_figcaption]:text-muted-foreground [&_figure]:my-5 [&_h1]:mt-7 [&_h1]:mb-3 [&_h1]:text-2xl [&_h1]:leading-snug [&_h1]:font-medium [&_h2]:mt-7 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:leading-snug [&_h2]:font-medium [&_h3]:mt-5 [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-medium [&_hr]:my-6 [&_img]:my-5 [&_img]:w-full [&_img]:rounded-md [&_img]:border [&_li]:my-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:ps-5 [&_p]:my-3 [&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:border [&_pre]:bg-muted [&_pre]:p-3 [&_pre]:text-[13px] [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:p-2 [&_th]:border [&_th]:p-2 [&_th]:text-start [&_ul]:my-3 [&_ul]:list-disc [&_ul]:ps-5 print:[&_img]:break-inside-avoid print:[&_pre]:break-inside-avoid"
        v-html="article.html"
      />

      <p
        v-if="article.link"
        class="mt-8 border-t pt-4 text-xs break-all text-muted-foreground print:text-black"
      >
        {{ t('print.source') }}
        <a :href="article.link" class="underline underline-offset-2">
          {{ article.link }}
        </a>
      </p>
    </article>
  </div>
</template>
