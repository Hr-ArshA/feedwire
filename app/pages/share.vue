<script setup>
import { computed, ref, watch } from 'vue';
import { Check, Link2, Rss, Search } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

const { t } = useI18n();
const route = useRoute();
const { user } = useAuth();
const { addFeed } = useReader();

useSeoMeta({ robots: 'noindex,nofollow' });
useHead(() => ({ title: `${t('share.pageTitle')} · Feedwire` }));

const shared = computed(() => {
  const raw = String(route.query.url || route.query.text || '').trim();
  const match = raw.match(/https?:\/\/[^\s]+/i);
  return match ? match[0] : raw;
});
const title = computed(() => String(route.query.title || '').trim());
const looksLikeFeed = computed(() =>
  /(?:\/rss|\/feed|\/atom|\.xml|format=rss|feed=)/i.test(shared.value)
);

const url = ref(shared.value);
const busy = ref(false);
const added = ref(false);
const error = ref(null);

watch(shared, (value) => {
  url.value = value;
  added.value = false;
  error.value = null;
});

const safeExternalUrl = computed(() => {
  const raw = url.value.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
});

async function add() {
  if (!url.value.trim()) return;
  busy.value = true;
  error.value = null;
  try {
    const ok = await addFeed(url.value.trim());
    if (ok) added.value = true;
  } catch (requestError) {
    error.value = requestError?.data?.error ?? requestError.message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="mx-auto max-w-xl px-4 py-8 pb-24 sm:px-6">
    <div class="rounded-xl border bg-card p-5 sm:p-6">
      <div class="flex items-center gap-2.5">
        <Rss class="size-5 text-primary" aria-hidden="true" />
        <h1 class="font-display text-2xl leading-tight font-medium">
          {{ t('share.pageTitle') }}
        </h1>
      </div>

      <p v-if="title" dir="auto" class="mt-3 text-sm font-medium">{{ title }}</p>

      <div class="mt-5 space-y-2">
        <label class="text-[13px] font-medium text-muted-foreground" for="shared-url">
          {{ t('share.link') }}
        </label>
        <Input id="shared-url" v-model="url" dir="ltr" placeholder="https://example.com/feed" />
        <div class="flex flex-wrap items-center gap-2">
          <Badge v-if="looksLikeFeed" variant="secondary">{{ t('share.looksLikeFeed') }}</Badge>
          <Badge v-else variant="outline">{{ t('share.articleOrSite') }}</Badge>
        </div>
      </div>

      <p v-if="error" class="mt-3 text-sm text-destructive" role="alert">{{ error }}</p>
      <p v-if="added" class="mt-3 flex items-center gap-1.5 text-sm text-primary">
        <Check class="size-4" aria-hidden="true" /> {{ t('share.added') }}
      </p>

      <div class="mt-5 flex flex-wrap gap-2">
        <template v-if="user">
          <Button :disabled="busy || !url.trim()" @click="add">
            <Rss />
            {{ busy ? t('action.loading') : t('share.addAsFeed') }}
          </Button>
          <Button variant="outline" as-child>
            <NuxtLink :to="{ path: '/reader', query: { q: url } }">
              <Search />
              {{ t('share.searchMine') }}
            </NuxtLink>
          </Button>
        </template>
        <template v-else>
          <Button as-child>
            <NuxtLink to="/login">{{ t('share.signIn') }}</NuxtLink>
          </Button>
        </template>
        <Button v-if="safeExternalUrl" variant="ghost" as-child>
          <a :href="safeExternalUrl" target="_blank" rel="noopener noreferrer">
            <Link2 />
            {{ t('share.open') }}
          </a>
        </Button>
      </div>
    </div>
  </div>
</template>
