<script setup>
import { computed, ref } from 'vue';
import { ArrowLeft, Loader2 } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const { refresh } = useAuth();
const { t } = useI18n();
const route = useRoute();

useHead(() => ({ title: `${t('auth.resetTitle')} · Feedwire` }));
useSeoMeta({ robots: 'noindex,nofollow' });

const token = computed(() => String(route.query.token ?? '').trim());

const password = ref('');
const confirm = ref('');
const error = ref('');
const pending = ref(false);

async function submit() {
  error.value = '';
  if (!token.value) {
    error.value = t('auth.errorMissingToken');
    return;
  }
  if (password.value.length < 8) {
    error.value = t('auth.errorShort');
    return;
  }
  if (password.value !== confirm.value) {
    error.value = t('auth.errorMismatch');
    return;
  }

  pending.value = true;
  try {
    await $fetch('/api/auth/reset', {
      method: 'POST',
      body: { token: token.value, password: password.value },
    });
    await refresh();
    await navigateTo('/reader');
  } catch (err) {
    error.value = err?.data?.error ?? err?.statusMessage ?? t('auth.errorReset');
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="mx-auto flex max-w-[420px] flex-col px-4 py-12 sm:px-6 sm:py-16">
    <h1 class="font-display text-3xl leading-tight font-medium">
      {{ t('auth.resetTitle') }}
    </h1>
    <p class="mt-2 text-sm leading-relaxed text-muted-foreground">
      {{ t('auth.resetSubtitle') }}
    </p>

    <form class="mt-7 flex flex-col gap-4" @submit.prevent="submit">
      <div class="flex flex-col gap-2">
        <label for="password" class="text-[13px] font-medium text-muted-foreground">
          {{ t('auth.newPassword') }}
        </label>
        <Input
          id="password"
          v-model="password"
          type="password"
          dir="ltr"
          autocomplete="new-password"
          required
          minlength="8"
          :placeholder="t('auth.passwordPlaceholder')"
          class="text-start rtl:text-end"
        />
      </div>

      <div class="flex flex-col gap-2">
        <label for="confirm" class="text-[13px] font-medium text-muted-foreground">
          {{ t('auth.confirmNew') }}
        </label>
        <Input
          id="confirm"
          v-model="confirm"
          type="password"
          dir="ltr"
          autocomplete="new-password"
          required
          :placeholder="t('auth.repeat')"
          class="text-start rtl:text-end"
        />
      </div>

      <p
        v-if="error"
        class="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-[13px] text-destructive"
        role="alert"
      >
        {{ error }}
      </p>

      <Button type="submit" class="mt-1 w-full" :disabled="pending">
        <Loader2 v-if="pending" class="animate-spin" />
        {{ pending ? t('auth.saving') : t('auth.saveNew') }}
      </Button>
    </form>

    <div class="mt-6 flex flex-col items-center gap-2 text-[13px] text-muted-foreground">
      <NuxtLink to="/forgot" class="font-medium text-primary hover:underline">
        {{ t('auth.requestNew') }}
      </NuxtLink>
      <NuxtLink to="/login" class="inline-flex items-center gap-1.5 hover:text-foreground">
        <ArrowLeft class="size-3.5 rtl:rotate-180" />
        {{ t('auth.backSignIn') }}
      </NuxtLink>
    </div>
  </div>
</template>
