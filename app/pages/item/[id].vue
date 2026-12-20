<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  ArrowLeft,
  Bookmark,
  Download,
  Eye,
  ExternalLink,
  FileCode,
  FileText,
  FileType,
  Headphones,
  Highlighter,
  Languages,
  Loader2,
  MoreHorizontal,
  Pause,
  Play,
  Printer,
  RotateCw,
  Star,
  Tag,
  Trash2,
  TriangleAlert,
  WifiOff,
  X,
} from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { hostOf } from '@/utils/format.js';
import { categoryLabel } from '@/lib/categories.js';
import {
  getLocalArticle,
  saveArticle,
  saveLocalTranslation,
} from '@/lib/local-db.js';

const route = useRoute();
const { user } = useAuth();
const config = useRuntimeConfig();
const requestFetch = useRequestFetch();

const itemId = computed(() => Number(route.params.id));
const siteUrl = String(config.public.siteUrl || '').replace(/\/+$/, '');
const canonical = computed(() => `${siteUrl}/item/${itemId.value}`);

/**
 * Always the fast path: the server answers with whatever it already has and
 * flags `pending` when the body still has to be downloaded. That keeps the
 * route transition instant, so the loading state can actually be shown instead
 * of the browser sitting on the previous page for the whole download.
 */
const {
  data: fetched,
  error: fetchError,
  pending,
} = await useAsyncData(
  () => `item:${itemId.value}`,
  () =>
    requestFetch(`/api/items/${itemId.value}/content?wait=0`),
  { watch: [itemId] }
);

const localArticle = ref(null);
const contentPending = ref(false);
const article = computed(() => localArticle.value ?? fetched.value ?? null);
const loading = computed(
  () => (pending.value || contentPending.value) && !article.value?.html
);
const offline = ref(false);

// The download can take a while for a hostile publisher; after a few seconds
// the loader explains itself and offers the original page instead.
const slowLoad = ref(false);
let slowLoadTimer = null;
watch(
  loading,
  (value) => {
    clearTimeout(slowLoadTimer);
    if (!value) {
      slowLoad.value = false;
      return;
    }
    slowLoadTimer = setTimeout(() => {
      slowLoad.value = true;
    }, 4000);
  },
  { immediate: true }
);
onBeforeUnmount(() => clearTimeout(slowLoadTimer));

function messageOf(value) {
  return typeof value === 'string' && value.trim() ? value : null;
}

const error = computed(() => {
  if (article.value?.html) return null;
  if (loading.value) return null;
  return (
    messageOf(article.value?.error) ??
    messageOf(fetchError.value?.data?.error) ??
    messageOf(fetchError.value?.statusMessage) ??
    messageOf(fetchError.value?.message) ??
    t('item.couldNotLoad')
  );
});

const partial = computed(() => Boolean(article.value?.partial));

const requestEvent = useRequestEvent();
if (
  import.meta.server &&
  requestEvent &&
  fetchError.value?.statusCode === 404
) {
  setResponseStatus(requestEvent, 404, t('item.notFound'));
}

const tab = ref('article');
const translation = ref(null);
const translating = ref(false);
const translateError = ref(null);

const exporting = ref(null);
const exportError = ref(null);
const retrying = ref(false);
const retryError = ref(null);

/* Engagement: readers who opened this story here, and how many liked it. */
const stats = ref(fetched.value?.stats ?? null);
const liking = ref(false);
const likeError = ref(null);

/* Machine summary, generated once on the server and cached on the story. */
const summary = ref(null);
const summaryLoading = ref(false);
const summaryError = ref(null);
const summaryOpen = ref(false);

/* Nearest neighbours in the vector space the search already uses. */
const related = ref([]);
const relatedLoading = ref(false);

const speech = useSpeech();
const listeningTo = ref(null);
const mounted = ref(false);

const { t, locale, format } = useI18n();
const articleEl = ref(null);
const isReadLater = ref(false);
const tags = ref([]);
const tagInput = ref('');
const note = ref('');
const noteSaving = ref(false);
const noteSaved = ref(false);
const highlights = ref([]);
const highlightNote = ref('');
const highlightError = ref(null);

const viewerLiked = computed(() => Boolean(stats.value?.liked));
const readersLabel = computed(() => Number(stats.value?.readers ?? 0));
const likesLabel = computed(() => Number(stats.value?.likes ?? 0));

const originalLink = computed(
  () => article.value?.resolved_link || article.value?.link || null
);
const host = computed(() => hostOf(originalLink.value));
const published = computed(() =>
  format.timeAgo(article.value?.published_at || article.value?.fetched_at)
);
const categoryName = computed(() =>
  article.value?.category ? categoryLabel(article.value.category, locale.value) : null
);
const backTo = computed(() => (user.value ? '/reader' : '/'));
const paragraphs = computed(() =>
  String(translation.value?.text ?? '')
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
);

const shareUrl = computed(() =>
  import.meta.client ? `${window.location.origin}/item/${itemId.value}` : canonical.value
);

const description = computed(() =>
  String(article.value?.summary || article.value?.text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200)
);

const ogImage = computed(() => {
  const match = String(article.value?.html ?? '').match(/<img[^>]+src="([^"]+)"/i);
  const src = match?.[1];
  if (!src) return undefined;
  return src.startsWith('http') ? src : `${siteUrl}${src}`;
});

const proseClasses =
  'text-base leading-7 text-foreground [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:my-5 [&_blockquote]:border-s-2 [&_blockquote]:border-primary/40 [&_blockquote]:ps-4 [&_blockquote]:text-muted-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[0.9em] [&_figcaption]:mt-2 [&_figcaption]:text-center [&_figcaption]:text-xs [&_figcaption]:text-muted-foreground [&_figure]:my-5 [&_h1]:mt-7 [&_h1]:mb-3 [&_h1]:text-2xl [&_h1]:leading-snug [&_h1]:font-medium [&_h2]:mt-7 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:leading-snug [&_h2]:font-medium [&_h3]:mt-5 [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-medium [&_hr]:my-6 [&_img]:my-5 [&_img]:w-full [&_img]:rounded-md [&_img]:border [&_li]:my-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:ps-5 [&_p]:my-3 [&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:border [&_pre]:bg-muted [&_pre]:p-3 [&_pre]:text-[13px] [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:p-2 [&_th]:border [&_th]:p-2 [&_th]:text-start [&_ul]:my-3 [&_ul]:list-disc [&_ul]:ps-5';

function markRead() {
  if (!user.value) return;
  $fetch(`/api/items/${itemId.value}`, {
    method: 'PATCH',
    body: { isRead: true },
  }).catch(() => {});
}

/** One row per reader on the server, so a revisit never inflates the count. */
function recordView() {
  if (!user.value) return;
  $fetch(`/api/items/${itemId.value}/view`, { method: 'POST' })
    .then((data) => {
      if (data?.stats) stats.value = data.stats;
    })
    .catch(() => {});
}

async function toggleLike() {
  if (!user.value || liking.value) return;
  liking.value = true;
  likeError.value = null;
  const next = !viewerLiked.value;
  try {
    const data = await $fetch(`/api/items/${itemId.value}`, {
      method: 'PATCH',
      body: { isFavorite: next },
    });
    stats.value = {
      ...(stats.value ?? {}),
      liked: Boolean(data?.item?.is_favorite),
      likes: Math.max(
        0,
        Number(stats.value?.likes ?? 0) + (next ? 1 : -1)
      ),
    };
  } catch (requestError) {
    likeError.value = requestError?.data?.error ?? t('item.likeFailed');
  } finally {
    liking.value = false;
  }
}

async function loadExtras() {
  if (!user.value) return;
  const targetId = itemId.value;
  try {
    const data = await $fetch(`/api/items/${targetId}/extras`);
    if (targetId !== itemId.value) return;
    tags.value = data.tags ?? [];
    note.value = data.note ?? '';
    highlights.value = data.highlights ?? [];
    isReadLater.value = Boolean(data.is_read_later);
  } catch {
    /* annotations are optional */
  }
}

async function toggleReadLater() {
  const next = !isReadLater.value;
  isReadLater.value = next;
  try {
    await $fetch(`/api/items/${itemId.value}`, {
      method: 'PATCH',
      body: { isReadLater: next },
    });
  } catch {
    isReadLater.value = !next;
  }
}

async function saveTags(next) {
  highlightError.value = null;
  try {
    const data = await $fetch(`/api/items/${itemId.value}/tags`, {
      method: 'PUT',
      body: { tags: next },
    });
    tags.value = data.tags ?? [];
  } catch (requestError) {
    highlightError.value = requestError?.data?.error ?? requestError.message;
  }
}

function addTag() {
  const value = tagInput.value.trim().toLowerCase();
  if (!value) return;
  if (!tags.value.includes(value)) saveTags([...tags.value, value]);
  tagInput.value = '';
}

function removeTag(tag) {
  saveTags(tags.value.filter((entry) => entry !== tag));
}

async function saveNote() {
  noteSaving.value = true;
  highlightError.value = null;
  try {
    await $fetch(`/api/items/${itemId.value}/note`, {
      method: 'PUT',
      body: { note: note.value },
    });
    noteSaved.value = true;
    setTimeout(() => {
      noteSaved.value = false;
    }, 2000);
  } catch (requestError) {
    highlightError.value = requestError?.data?.error ?? requestError.message;
  } finally {
    noteSaving.value = false;
  }
}

async function addHighlight() {
  highlightError.value = null;
  const selection = import.meta.client ? window.getSelection() : null;
  const quote = selection?.toString().trim();
  if (!quote) {
    highlightError.value = t('item.selectTextFirst');
    return;
  }
  try {
    const data = await $fetch(`/api/items/${itemId.value}/highlights`, {
      method: 'POST',
      body: { quote, note: highlightNote.value || null },
    });
    highlights.value = [data.highlight, ...highlights.value];
    highlightNote.value = '';
    selection?.removeAllRanges();
  } catch (requestError) {
    highlightError.value = requestError?.data?.error ?? requestError.message;
  }
}

async function removeHighlight(id) {
  try {
    await $fetch(`/api/items/${itemId.value}/highlights/${id}`, {
      method: 'DELETE',
    });
    highlights.value = highlights.value.filter((entry) => entry.id !== id);
  } catch {
    /* ignore */
  }
}

async function loadSummary() {
  if (summaryLoading.value) return;
  summaryOpen.value = true;
  if (summary.value?.summary) return;
  const targetId = itemId.value;
  summaryLoading.value = true;
  summaryError.value = null;
  try {
    const res = await $fetch(`/api/items/${targetId}/summary`, {
      method: 'POST',
      body: {},
    });
    if (targetId !== itemId.value) return;
    summary.value = res;
  } catch (requestError) {
    if (targetId !== itemId.value) return;
    summaryError.value =
      requestError?.data?.error ??
      requestError?.message ??
      t('item.summaryFailed');
  } finally {
    if (targetId === itemId.value) summaryLoading.value = false;
  }
}

async function loadRelated() {
  if (relatedLoading.value || related.value.length) return;
  const targetId = itemId.value;
  relatedLoading.value = true;
  try {
    const data = await $fetch(`/api/items/${targetId}/related`, {
      query: { limit: 5 },
    });
    if (targetId !== itemId.value) return;
    related.value = data.items ?? [];
  } catch {
    /* related stories are a bonus, never an error state */
  } finally {
    if (targetId === itemId.value) relatedLoading.value = false;
  }
}

function listen(target) {
  const text =
    target === 'summary'
      ? summary.value?.summary
      : article.value?.text || article.value?.summary;
  if (!text) return;
  const lang = /[\u0600-\u06FF]/.test(text) ? 'fa' : 'en';
  listeningTo.value = target;
  speech.toggle(text, lang);
}

function stopListening() {
  speech.stop();
  listeningTo.value = null;
}

async function loadTranslation() {
  const targetId = itemId.value;
  try {
    const data = await $fetch(
      `/api/items/${targetId}/translation?lang=fa`
    );
    if (targetId !== itemId.value) return;
    if (data?.translation?.text) translation.value = data.translation;
  } catch {
    /* translation is optional */
  }
}

async function retry() {
  if (retrying.value) return;
  retrying.value = true;
  retryError.value = null;
  try {
    const data = await $fetch(`/api/items/${itemId.value}/refresh-content`, {
      method: 'POST',
    });
    localArticle.value = null;
    fetched.value = data;
    if (data?.stats) stats.value = data.stats;
    if (data.html) {
      saveArticle(data).catch(() => {});
      loadTranslation();
    }
  } catch (requestError) {
    retryError.value =
      requestError?.data?.error ??
      requestError?.message ??
      t('item.retryFailed');
  } finally {
    retrying.value = false;
  }
}

async function translate() {
  tab.value = 'translation';
  if (translating.value || translation.value?.text) return;
  if (!article.value?.html) {
    translateError.value = t('item.noTextToTranslate');
    return;
  }

  const targetId = itemId.value;
  translating.value = true;
  translateError.value = null;
  try {
    const data = await $fetch(`/api/items/${targetId}/translate`, {
      method: 'POST',
      body: { lang: 'fa' },
    });
    if (targetId !== itemId.value) return;
    translation.value = data.translation;
    saveLocalTranslation(targetId, data.translation).catch(() => {});
  } catch (requestError) {
    if (targetId !== itemId.value) return;
    translateError.value =
      requestError?.data?.error ??
      requestError?.message ??
      t('item.translationFailed');
  } finally {
    if (targetId === itemId.value) translating.value = false;
  }
}

async function download(format, lang = null) {
  if (exporting.value) return;
  exporting.value = `${lang ?? 'src'}:${format}`;
  exportError.value = null;
  try {
    const query = new URLSearchParams({ format });
    if (lang) query.set('lang', lang);
    const response = await $fetch.raw(
      `/api/items/${itemId.value}/export?${query}`,
      { responseType: 'blob' }
    );
    const disposition = response.headers.get('content-disposition') ?? '';
    const utf8Name = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
    const filename = utf8Name
      ? decodeURIComponent(utf8Name)
      : /filename="([^"]+)"/.exec(disposition)?.[1] ?? `article.${format}`;
    const url = URL.createObjectURL(response._data);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (requestError) {
    exportError.value =
      requestError?.data?.error ?? requestError?.message ?? t('item.exportFailed');
  } finally {
    exporting.value = null;
  }
}

function exportPdf(lang = null) {
  const suffix = lang ? `&lang=${lang}` : '';
  window.open(`/print/${itemId.value}?auto=1${suffix}`, '_blank', 'noopener');
}

async function loadContent() {
  if (contentPending.value) return;
  const targetId = itemId.value;
  contentPending.value = true;
  try {
    const data = await $fetch(`/api/items/${targetId}/content`);
    if (targetId !== itemId.value) return;
    fetched.value = data;
    if (data?.stats) stats.value = data.stats;
    if (data?.html) {
      saveArticle(data).catch(() => {});
      loadTranslation();
      markRead();
    }
  } catch (requestError) {
    if (targetId !== itemId.value) return;
    fetchError.value = requestError;
  } finally {
    if (targetId === itemId.value) contentPending.value = false;
  }
}

watch(itemId, async (newId) => {
  localArticle.value = null;
  contentPending.value = false;
  offline.value = false;
  tab.value = 'article';
  translation.value = null;
  translating.value = false;
  translateError.value = null;
  exportError.value = null;
  likeError.value = null;
  highlightError.value = null;
  retryError.value = null;
  stats.value = null;
  summary.value = null;
  summaryLoading.value = false;
  summaryOpen.value = false;
  summaryError.value = null;
  related.value = [];
  relatedLoading.value = false;
  tags.value = [];
  note.value = '';
  highlights.value = [];
  isReadLater.value = false;
  stopListening();
  loadExtras();
  loadRelated();
  if (import.meta.client) {
    const local = await getLocalArticle(newId).catch(() => null);
    if (newId === itemId.value && local?.html && !fetched.value?.html) {
      localArticle.value = { ...local, content_indexed: true, error: null };
      translation.value = local.translation ?? null;
      offline.value = true;
    }
  }
});

// The session resolves asynchronously; load annotations once the reader is
// known, not only on the first mount.
watch(
  () => user.value?.id,
  (id) => {
    if (id) loadExtras();
  }
);

// Client-side navigation lands on a pending shell too; fetch the body as soon
// as the server says it is not cached.
watch(
  () => fetched.value?.pending,
  (isPending) => {
    if (isPending && import.meta.client && !contentPending.value) loadContent();
  }
);

onMounted(async () => {
  mounted.value = true;
  recordView();
  loadRelated();
  loadExtras();

  if (article.value?.html) {
    saveArticle(article.value).catch(() => {});
    loadTranslation();
    markRead();
    return;
  }

  const local = await getLocalArticle(itemId.value).catch(() => null);
  if (local?.html) {
    localArticle.value = { ...local, content_indexed: true, error: null };
    translation.value = local.translation ?? null;
    offline.value = true;
    return;
  }

  // The server sent the shell without waiting for the publisher; fetch the
  // body now. Extraction is single-flight on the server, so a prefetch that
  // started when the card was pressed is reused instead of downloaded twice.
  if (!article.value?.error) await loadContent();
});

const seoTitle = computed(() =>
  article.value?.title
    ? `${article.value.title} · Feedwire`
    : fetchError.value?.statusCode === 404
      ? `${t('item.notFound')} · Feedwire`
      : `${t('item.seoReading')} · Feedwire`
);
const seoDescription = computed(
  () => description.value || t('item.defaultDescription')
);
const seoRobots = computed(() =>
  error.value ? 'noindex,nofollow' : 'index,follow'
);
const seoImage = computed(() => ogImage.value);
const seoArticleTitle = computed(() => article.value?.title);

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  robots: seoRobots,
  ogType: 'article',
  ogSiteName: 'Feedwire',
  ogTitle: seoArticleTitle,
  ogDescription: seoDescription,
  ogUrl: canonical,
  ogImage: seoImage,
  twitterCard: 'summary_large_image',
  twitterTitle: seoArticleTitle,
  twitterDescription: seoDescription,
  twitterImage: seoImage,
  articlePublishedTime: computed(() => article.value?.published_at),
  articleModifiedTime: computed(() => article.value?.fetched_at),
});

useHead(() => ({
  link: [{ rel: 'canonical', href: canonical.value }],
  script: article.value?.title
    ? [
        {
          type: 'application/ld+json',
          innerHTML: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'NewsArticle',
            headline: article.value.title,
            datePublished: article.value.published_at ?? undefined,
            dateModified: article.value.fetched_at ?? undefined,
            description: description.value,
            image: ogImage.value ? [ogImage.value] : undefined,
            mainEntityOfPage: canonical.value,
            author: {
              '@type': 'Organization',
              name: article.value.feed_title || 'Feedwire',
            },
            publisher: { '@type': 'Organization', name: 'Feedwire' },
          }).replace(/</g, '\\u003c'),
        },
      ]
    : [],
}));
</script>

<template>
  <div class="mx-auto max-w-[760px] px-4 py-5 pb-16 sm:px-6 sm:py-8">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
      <Button variant="ghost" size="sm" as-child>
        <NuxtLink :to="backTo">
          <ArrowLeft class="rtl:rotate-180" />
          {{ t('action.back') }}
        </NuxtLink>
      </Button>

      <div
        class="flex flex-wrap items-center justify-end gap-1.5"
        role="toolbar"
        :aria-label="t('item.tools')"
      >
        <Button
          v-if="user"
          variant="outline"
          size="sm"
          class="px-2.5"
          :disabled="liking"
          :aria-pressed="viewerLiked"
          :aria-label="viewerLiked ? t('item.unlikeAria') : t('item.likeAria')"
          :class="viewerLiked && 'text-primary'"
          @click="toggleLike"
        >
          <Star :class="viewerLiked && 'fill-current'" />
          <span class="tabular-nums">{{ format.number(likesLabel) }}</span>
        </Button>

        <Button
          v-if="user"
          variant="outline"
          size="icon-sm"
          :aria-pressed="isReadLater"
          :aria-label="isReadLater ? t('item.removeReadLater') : t('item.readLater')"
          :class="isReadLater && 'text-primary'"
          @click="toggleReadLater"
        >
          <Bookmark :class="isReadLater && 'fill-current'" />
        </Button>

        <Button
          v-if="article?.html"
          variant="outline"
          size="sm"
          :disabled="summaryLoading"
          :aria-label="t('item.summary')"
          @click="loadSummary"
        >
          <Loader2 v-if="summaryLoading" class="animate-spin" />
          <FileText v-else />
          <span class="hidden sm:inline">{{ t('item.summary') }}</span>
        </Button>

        <DropdownMenu v-if="article?.html">
          <DropdownMenuTrigger as-child>
            <Button
              variant="outline"
              size="sm"
              :disabled="!!exporting"
              :aria-label="t('item.moreTools')"
            >
              <Loader2 v-if="exporting" class="animate-spin" />
              <MoreHorizontal v-else />
              <span class="hidden sm:inline">{{ t('item.moreTools') }}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <template v-if="mounted && article?.text && speech.supported.value">
              <DropdownMenuItem @select="listen('article')">
                <Pause v-if="speech.speaking.value && !speech.paused.value" />
                <Play v-else-if="speech.paused.value" />
                <Headphones v-else />
                {{ speech.speaking.value ? t('item.pause') : t('item.listen') }}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </template>

            <DropdownMenuItem @select="download('html')">
              <FileCode />
              {{ t('item.downloadHtml') }}
            </DropdownMenuItem>
            <DropdownMenuItem @select="download('md')">
              <FileText />
              {{ t('item.downloadMarkdown') }}
            </DropdownMenuItem>
            <DropdownMenuItem @select="download('txt')">
              <FileType />
              {{ t('item.downloadText') }}
            </DropdownMenuItem>
            <DropdownMenuItem @select="exportPdf()">
              <Printer />
              {{ t('item.downloadPdf') }}
            </DropdownMenuItem>

            <template v-if="translation?.text">
              <DropdownMenuSeparator />
              <DropdownMenuItem @select="download('html', 'fa')">
                <Languages />
                {{ t('item.translationMenu', { format: 'HTML' }) }}
              </DropdownMenuItem>
              <DropdownMenuItem @select="download('md', 'fa')">
                <Languages />
                {{ t('item.translationMenu', { format: 'Markdown' }) }}
              </DropdownMenuItem>
              <DropdownMenuItem @select="download('txt', 'fa')">
                <Languages />
                {{ t('item.translationMenu', { format: t('item.downloadText') }) }}
              </DropdownMenuItem>
              <DropdownMenuItem @select="exportPdf('fa')">
                <Printer />
                {{ t('item.translationMenu', { format: 'PDF' }) }}
              </DropdownMenuItem>
            </template>
          </DropdownMenuContent>
        </DropdownMenu>

        <ShareMenu
          v-if="article?.title"
          :url="shareUrl"
          :title="article.title"
        />

        <Button
          v-if="originalLink"
          variant="outline"
          size="sm"
          as-child
          :aria-label="t('item.openOriginal')"
        >
          <a :href="originalLink" target="_blank" rel="noopener noreferrer">
            <span class="hidden md:inline">{{ t('item.openOriginal') }}</span>
            <ExternalLink />
          </a>
        </Button>
      </div>
    </div>

    <p
      v-if="exportError"
      class="mb-3 rounded-md border border-destructive/40 bg-destructive/10 px-3.5 py-2 text-[13px] text-destructive"
      role="alert"
    >
      {{ exportError }}
    </p>

    <p
      v-if="retryError"
      class="mb-3 rounded-md border border-destructive/40 bg-destructive/10 px-3.5 py-2 text-[13px] text-destructive"
      role="alert"
    >
      {{ retryError }}
    </p>

    <p
      v-if="likeError"
      class="mb-3 rounded-md border border-destructive/40 bg-destructive/10 px-3.5 py-2 text-[13px] text-destructive"
      role="alert"
    >
      {{ likeError }}
    </p>

    <div
      v-if="speech.error.value"
      class="mb-3 flex items-start gap-2 rounded-md border bg-muted/50 px-3.5 py-2 text-sm"
    >
      <Headphones class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <p class="flex-1 text-muted-foreground">{{ speech.error.value }}</p>
      <Button variant="ghost" size="sm" @click="speech.error.value = null">
        {{ t('common.dismiss') }}
      </Button>
    </div>

    <p
      v-if="offline"
      class="mb-3 inline-flex items-center gap-1.5 rounded-md border bg-muted/50 px-3 py-1.5 text-xs text-muted-foreground"
    >
      <WifiOff class="size-3.5" aria-hidden="true" />
      {{ t('item.offlineCopy') }}
    </p>

    <article ref="articleEl" class="overflow-hidden rounded-xl border bg-card">
      <header class="border-b px-4 py-5 sm:px-8 sm:py-6">
        <div
          v-if="article"
          class="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground"
        >
          <span v-if="categoryName && article.category !== 'other'">
            {{ categoryName }}
          </span>
          <span v-if="article.feed_title" class="max-w-[18rem] truncate">
            {{ article.feed_title }}
          </span>
          <span v-if="article.author" class="max-w-[12rem] truncate">
            {{ article.author }}
          </span>
          <span v-if="host" class="hidden sm:inline">{{ host }}</span>
          <span v-if="published">{{ published }}</span>
          <span v-if="readersLabel > 0" class="inline-flex items-center gap-1">
            <Eye class="size-3.5" aria-hidden="true" />
            <span class="tabular-nums">{{ format.number(readersLabel) }}</span>
            {{ readersLabel === 1 ? t('item.reader') : t('item.readers') }}
          </span>
          <span v-if="likesLabel > 0" class="inline-flex items-center gap-1">
            <Star class="size-3.5" aria-hidden="true" />
            <span class="tabular-nums">{{ format.number(likesLabel) }}</span>
            {{ likesLabel === 1 ? t('item.like') : t('item.likes') }}
          </span>
          <a
            v-if="originalLink"
            :href="originalLink"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 underline decoration-border underline-offset-2 outline-none transition-colors hover:text-foreground focus-visible:text-foreground"
          >
            <ExternalLink class="size-3.5" aria-hidden="true" />
            {{ t('item.source') }}
          </a>
        </div>

        <h1
          v-if="article"
          dir="auto"
          class="font-display text-[28px] leading-snug font-medium sm:text-[34px]"
        >
          {{ article.title }}
        </h1>
        <Skeleton v-else class="h-8 w-3/4" />

        <p
          v-if="article?.content_indexed === false && article.html"
          class="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground"
        >
          <Loader2 class="size-3.5 animate-spin" aria-hidden="true" />
          {{ t('item.indexingStory') }}
        </p>
      </header>

      <Tabs v-model="tab" class="px-4 py-5 sm:px-8 sm:py-6">
        <TabsList>
          <TabsTrigger value="article">{{ t('item.articleTab') }}</TabsTrigger>
          <TabsTrigger value="translation" @click="translate">
            <Languages />
            فارسی
          </TabsTrigger>
        </TabsList>

        <TabsContent value="article" class="mt-5">
          <div v-if="loading" class="flex flex-col gap-4">
            <div
              class="flex items-start gap-3 rounded-lg border bg-muted/40 px-4 py-3"
              role="status"
              aria-live="polite"
            >
              <Loader2 class="mt-0.5 size-4 shrink-0 animate-spin text-primary" />
              <div class="min-w-0 flex-1">
                <p class="text-sm font-medium">{{ t('item.loadingTitle') }}</p>
                <p class="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                  {{ slowLoad ? t('item.loadingSlow') : t('item.loadingText') }}
                </p>
                <div v-if="slowLoad" class="mt-2 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" @click="retry">
                    <RotateCw />
                    {{ t('action.tryAgain') }}
                  </Button>
                  <Button v-if="originalLink" variant="outline" size="sm" as-child>
                    <a :href="originalLink" target="_blank" rel="noopener noreferrer">
                      {{ t('item.openOriginalPage') }}
                      <ExternalLink />
                    </a>
                  </Button>
                </div>
              </div>
            </div>
            <div class="space-y-3">
              <Skeleton class="h-4 w-full" />
              <Skeleton class="h-4 w-11/12" />
              <Skeleton class="h-4 w-10/12" />
              <Skeleton class="h-40 w-full" />
              <Skeleton class="h-4 w-full" />
              <Skeleton class="h-4 w-9/12" />
            </div>
          </div>

          <div
            v-else-if="error"
            class="flex flex-col items-start gap-2 rounded-lg border border-dashed px-5 py-6"
          >
            <p class="inline-flex items-center gap-1.5 text-sm font-medium">
              <TriangleAlert class="size-4 text-destructive" aria-hidden="true" />
              {{ t('item.couldNotShow') }}
            </p>
            <p class="text-sm leading-relaxed text-muted-foreground">{{ error }}</p>
            <div class="mt-1 flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                :disabled="retrying"
                @click="retry"
              >
                <Loader2 v-if="retrying" class="animate-spin" />
                <RotateCw v-else />
                {{ retrying ? t('action.loading') : t('action.tryAgain') }}
              </Button>
              <Button v-if="originalLink" variant="outline" size="sm" as-child>
                <a :href="originalLink" target="_blank" rel="noopener noreferrer">
                  {{ t('item.openOriginalPage') }}
                  <ExternalLink />
                </a>
              </Button>
            </div>
          </div>

          <template v-else-if="article">
            <div
              v-if="partial"
              class="mb-4 rounded-lg border bg-muted/50 px-4 py-3 text-sm"
            >
              <p class="inline-flex items-center gap-1.5 font-medium">
                <TriangleAlert class="size-4 text-primary" aria-hidden="true" />
                {{ t('item.previewOnly') }}
              </p>
              <p class="mt-1 leading-relaxed text-muted-foreground">
                {{
                  article.error
                    ? t('item.previewText', { error: article.error })
                    : t('item.previewText', { error: '' })
                }}
              </p>
              <div class="mt-2 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  :disabled="retrying"
                  @click="retry"
                >
                  <Loader2 v-if="retrying" class="animate-spin" />
                  <RotateCw v-else />
                  {{ retrying ? t('action.loading') : t('action.tryAgain') }}
                </Button>
                <Button v-if="originalLink" variant="outline" size="sm" as-child>
                  <a :href="originalLink" target="_blank" rel="noopener noreferrer">
                    {{ t('item.readOn', { host: host || t('view.feed') }) }}
                    <ExternalLink />
                  </a>
                </Button>
              </div>
            </div>

            <div
              v-if="summaryOpen"
              class="mb-4 rounded-lg border bg-muted/40 px-4 py-3"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="inline-flex items-center gap-1.5 text-sm font-medium">
                  <FileText class="size-4 text-muted-foreground" aria-hidden="true" />
                  {{ t('item.summaryTitle') }}
                  <span v-if="summary?.engine" class="text-xs font-normal text-muted-foreground">
                    {{ summary.engine }}
                  </span>
                </p>
                <div class="flex items-center gap-1">
                  <Button
                    v-if="summary?.summary && mounted && speech.supported.value"
                    variant="ghost"
                    size="sm"
                    :aria-label="
                      speech.speaking.value
                        ? t('item.summaryPause')
                        : t('item.summaryListen')
                    "
                    @click="listen('summary')"
                  >
                    <Pause v-if="speech.speaking.value && !speech.paused.value" />
                    <Play v-else-if="speech.paused.value" />
                    <Headphones v-else />
                    <span class="hidden sm:inline">
                      {{ speech.speaking.value ? t('item.pause') : t('item.listen') }}
                    </span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    :aria-label="t('item.summaryClose')"
                    @click="summaryOpen = false"
                  >
                    <X />
                  </Button>
                </div>
              </div>

              <p
                v-if="summaryLoading"
                class="mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground"
              >
                <Loader2 class="size-4 animate-spin" aria-hidden="true" />
                {{ t('item.summaryLoading') }}
              </p>
              <p v-else-if="summaryError" class="mt-2 text-sm text-destructive" role="alert">
                {{ summaryError }}
              </p>
              <p v-else-if="summary?.summary" class="mt-2 text-[15px] leading-relaxed">
                {{ summary.summary }}
              </p>
            </div>

            <div :class="proseClasses" dir="auto" v-html="article.html" />
          </template>
        </TabsContent>

        <TabsContent value="translation" class="mt-5" dir="rtl">
          <div v-if="translating" class="space-y-3">
            <p class="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 class="size-4 animate-spin" aria-hidden="true" />
              {{ t('item.loadingTranslation') }}
            </p>
            <Skeleton class="h-4 w-full" />
            <Skeleton class="h-4 w-11/12" />
            <Skeleton class="h-4 w-10/12" />
            <Skeleton class="h-4 w-full" />
          </div>

          <div
            v-else-if="translateError"
            class="flex flex-col items-start gap-2 rounded-lg border border-dashed px-5 py-6"
          >
            <p class="inline-flex items-center gap-1.5 text-sm font-medium">
              <TriangleAlert class="size-4 text-destructive" aria-hidden="true" />
              {{ t('item.translateFailedTitle') }}
            </p>
            <p class="text-sm text-muted-foreground" dir="ltr">
              {{ translateError }}
            </p>
            <Button variant="outline" size="sm" class="mt-1" @click="translate">
              {{ t('action.tryAgain') }}
            </Button>
          </div>

          <div v-else-if="paragraphs.length" class="text-base leading-8">
            <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 class="font-display text-xl leading-snug font-medium">
                {{ translation.title || article.title }}
              </h2>
              <DropdownMenu>
                <DropdownMenuTrigger as-child>
                  <Button
                    variant="outline"
                    size="sm"
                    :disabled="!!exporting"
                    :aria-label="t('item.exportTranslation')"
                  >
                    <Download />
                    <span class="hidden sm:inline">
                      {{ exporting ? t('item.exporting') : t('item.exportTranslation') }}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem @select="download('html', 'fa')">
                    <FileCode />
                    {{ t('item.downloadHtml') }}
                  </DropdownMenuItem>
                  <DropdownMenuItem @select="download('md', 'fa')">
                    <FileText />
                    {{ t('item.downloadMarkdown') }}
                  </DropdownMenuItem>
                  <DropdownMenuItem @select="download('txt', 'fa')">
                    <FileType />
                    {{ t('item.downloadText') }}
                  </DropdownMenuItem>
                  <DropdownMenuItem @select="exportPdf('fa')">
                    <Printer />
                    {{ t('item.downloadPdf') }}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <p v-for="(part, index) in paragraphs" :key="index" class="my-3">
              {{ part }}
            </p>
            <p class="mt-6 text-xs text-muted-foreground">
              {{ t('item.translationNote') }}
            </p>
          </div>

          <div v-else class="flex flex-col items-start gap-2 py-4">
            <p class="text-sm text-muted-foreground">
              {{ t('item.noTranslation') }}
            </p>
            <Button variant="outline" size="sm" @click="translate">
              <Languages />
              {{ t('item.getTranslation') }}
            </Button>
          </div>
        </TabsContent>
      </Tabs>
    </article>

    <section v-if="user" class="mt-4 rounded-xl border bg-card">
      <div class="border-b px-4 py-3.5 sm:px-5">
        <h2 class="font-display text-lg leading-snug font-medium">
          {{ t('annotations.title') }}
        </h2>
      </div>

      <div class="grid gap-5 p-4 sm:grid-cols-2 sm:p-5">
        <div>
          <p class="mb-2 text-[13px] font-medium text-muted-foreground">
            {{ t('annotations.tags') }}
          </p>
          <div class="flex flex-wrap gap-1.5">
            <Badge v-for="tag in tags" :key="tag" variant="secondary" class="gap-1.5">
              {{ tag }}
              <button
                type="button"
                class="rounded-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
                :aria-label="t('annotations.removeTag', { tag })"
                @click="removeTag(tag)"
              >
                <X class="size-3" />
              </button>
            </Badge>
          </div>
          <div class="mt-2 flex gap-2">
            <Input
              v-model="tagInput"
              :placeholder="t('annotations.tagsPlaceholder')"
              :aria-label="t('annotations.tagAria')"
              class="h-9"
              @keydown.enter.prevent="addTag"
            />
            <Button variant="outline" size="sm" class="h-9" @click="addTag">
              <Tag />
              {{ t('action.add') }}
            </Button>
          </div>
        </div>

        <div>
          <p class="mb-2 text-[13px] font-medium text-muted-foreground">
            {{ t('annotations.note') }}
          </p>
          <Textarea
            v-model="note"
            :placeholder="t('annotations.notePlaceholder')"
            :aria-label="t('annotations.noteAria')"
          />
          <div class="mt-2 flex items-center gap-2">
            <Button size="sm" :disabled="noteSaving" @click="saveNote">
              {{ noteSaving ? t('action.loading') : t('action.save') }}
            </Button>
            <span v-if="noteSaved" class="text-[13px] text-muted-foreground">
              {{ t('annotations.saved') }}
            </span>
          </div>
        </div>
      </div>

      <div class="border-t p-4 sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="text-[13px] font-medium text-muted-foreground">
            {{ t('annotations.highlights') }}
          </p>
          <Button variant="outline" size="sm" @click="addHighlight">
            <Highlighter />
            {{ t('annotations.addHighlight') }}
          </Button>
        </div>
        <Input
          v-model="highlightNote"
          :placeholder="t('annotations.notePlaceholder')"
          :aria-label="t('annotations.noteAria')"
          class="mt-2 h-9"
        />
        <p v-if="highlightError" class="mt-2 text-[13px] text-destructive" role="alert">
          {{ highlightError }}
        </p>
        <ul v-if="highlights.length" class="mt-3 flex flex-col gap-2">
          <li
            v-for="entry in highlights"
            :key="entry.id"
            class="rounded-lg border bg-background p-3"
          >
            <blockquote
              dir="auto"
              class="border-s-2 border-primary/50 ps-3 text-sm leading-relaxed"
            >
              {{ entry.quote }}
            </blockquote>
            <p v-if="entry.note" dir="auto" class="mt-1.5 text-[13px] text-muted-foreground">
              {{ entry.note }}
            </p>
            <Button
              variant="ghost"
              size="icon-sm"
              class="mt-1"
              :aria-label="t('annotations.remove')"
              @click="removeHighlight(entry.id)"
            >
              <Trash2 />
            </Button>
          </li>
        </ul>
        <p v-else class="mt-3 text-[13px] text-muted-foreground">
          {{ t('annotations.noHighlights') }}
        </p>
      </div>
    </section>

    <section v-if="related.length" class="mt-4 rounded-xl border bg-card">
      <div class="flex items-center justify-between gap-2 border-b px-4 py-3.5 sm:px-5">
        <h2 class="font-display text-lg leading-snug font-medium">
          {{ t('item.related') }}
        </h2>
        <span class="text-xs text-muted-foreground">
          {{ t('item.relatedSimilarity') }}
        </span>
      </div>
      <ul class="divide-y">
        <li v-for="entry in related" :key="entry.id">
          <NuxtLink
            :to="`/item/${entry.id}`"
            class="flex items-start gap-3 px-4 py-3 transition-colors duration-150 hover:bg-accent/60 focus-visible:bg-accent/60 focus-visible:outline-none sm:px-5"
          >
            <div class="min-w-0 flex-1">
              <p dir="auto" class="text-sm leading-snug font-medium">{{ entry.title }}</p>
              <p
                class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground"
              >
                <span class="max-w-[14rem] truncate">{{ entry.feed_title }}</span>
                <span v-if="entry.published_at">
                  {{ format.timeAgo(entry.published_at) }}
                </span>
                <span v-if="entry.readers > 0" class="inline-flex items-center gap-1">
                  <Eye class="size-3.5" aria-hidden="true" />
                  <span class="tabular-nums">{{ format.number(entry.readers) }}</span>
                </span>
              </p>
            </div>
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>
