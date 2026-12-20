<script setup>
import { ref } from 'vue';
import { Loader2 } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const { login } = useAuth();
const { t } = useI18n();

useHead(() => ({ title: `${t('auth.signInTitle')} · Feedwire` }));
useSeoMeta({ robots: 'noindex,nofollow' });

const email = ref('');
const password = ref('');
const error = ref('');
const pending = ref(false);

async function submit() {
  error.value = '';
  pending.value = true;
  try {
    await login(email.value.trim(), password.value);
    await navigateTo('/reader');
  } catch (err) {
    error.value = err?.data?.error ?? err?.statusMessage ?? t('auth.errorSignIn');
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="mx-auto flex max-w-[420px] flex-col px-4 py-12 sm:px-6 sm:py-16">
    <h1 class="font-display text-3xl leading-tight font-medium">
      {{ t('auth.signInTitle') }}
    </h1>
    <p class="mt-2 text-sm leading-relaxed text-muted-foreground">
      {{ t('auth.signInSubtitle') }}
    </p>

    <form class="mt-7 flex flex-col gap-4" @submit.prevent="submit">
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

      <div class="flex flex-col gap-2">
        <div class="flex items-center justify-between gap-2">
          <label for="password" class="text-[13px] font-medium text-muted-foreground">
            {{ t('auth.password') }}
          </label>
          <NuxtLink
            to="/forgot"
            class="text-[13px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:text-foreground"
          >
            {{ t('auth.forgot') }}
          </NuxtLink>
        </div>
        <Input
          id="password"
          v-model="password"
          type="password"
          dir="ltr"
          autocomplete="current-password"
          required
          placeholder="••••••••"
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
        {{ pending ? t('auth.signingIn') : t('action.signIn') }}
      </Button>
    </form>

    <p class="mt-6 text-center text-[13px] text-muted-foreground">
      {{ t('auth.noAccount') }}
      <NuxtLink to="/register" class="font-medium text-primary hover:underline">
        {{ t('auth.createOne') }}
      </NuxtLink>
    </p>
  </div>
</template>
