<script setup>
import { ref } from 'vue';
import { ArrowLeft, Loader2, MailCheck } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const { t } = useI18n();

useHead(() => ({ title: `${t('auth.forgotTitle')} · Feedwire` }));
useSeoMeta({ robots: 'noindex,nofollow' });

const email = ref('');
const pending = ref(false);
const sent = ref(false);
const error = ref('');
const devLink = ref(null);

async function submit() {
  error.value = '';
  pending.value = true;
  try {
    const data = await $fetch('/api/auth/forgot', {
      method: 'POST',
      body: { email: email.value.trim() },
    });
    devLink.value = data?.resetUrl ?? null;
    sent.value = true;
  } catch (err) {
    error.value = err?.data?.error ?? err?.statusMessage ?? t('auth.errorForgot');
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="mx-auto flex max-w-[420px] flex-col px-4 py-12 sm:px-6 sm:py-16">
    <h1 class="font-display text-3xl leading-tight font-medium">
      {{ t('auth.forgotTitle') }}
    </h1>
    <p class="mt-2 text-sm leading-relaxed text-muted-foreground">
      {{ t('auth.forgotSubtitle') }}
    </p>

    <div
      v-if="sent"
      class="mt-7 flex flex-col gap-3 rounded-xl border bg-card p-5"
    >
      <div class="flex items-center gap-2 text-sm font-medium">
        <MailCheck class="size-4 text-primary" aria-hidden="true" />
        {{ t('auth.checkInbox') }}
      </div>
      <p class="text-sm leading-relaxed text-muted-foreground">
        {{ t('auth.sentText') }}
      </p>
      <div v-if="devLink" class="flex flex-col gap-2 rounded-lg border border-dashed p-3">
        <p class="text-xs leading-relaxed text-muted-foreground">
          {{ t('auth.devLink') }}
        </p>
        <Button as-child size="sm" class="self-start">
          <a :href="devLink">{{ t('auth.openReset') }}</a>
        </Button>
      </div>
      <Button variant="outline" size="sm" class="self-start" as-child>
        <NuxtLink to="/login">
          <ArrowLeft class="rtl:rotate-180" />
          {{ t('auth.backSignIn') }}
        </NuxtLink>
      </Button>
    </div>

    <form v-else class="mt-7 flex flex-col gap-4" @submit.prevent="submit">
      <div class="flex flex-col gap-2">
        <label for="email" class="text-[13px] font-medium text-muted-foreground">
          {{ t('auth.email') }}
        </label>
        <Input
          id="email"
          v-model="email"
          type="email"
          dir="ltr"
          autocomplete="email"
          required
          placeholder="you@example.com"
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
        {{ pending ? t('auth.sending') : t('auth.sendReset') }}
      </Button>
    </form>

    <p v-if="!sent" class="mt-6 text-center text-[13px] text-muted-foreground">
      {{ t('auth.remembered') }}
      <NuxtLink to="/login" class="font-medium text-primary hover:underline">
        {{ t('auth.signInLink') }}
      </NuxtLink>
    </p>
  </div>
</template>
