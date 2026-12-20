<script setup>
import { ref } from 'vue';
import { Loader2 } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const { register } = useAuth();
const { t } = useI18n();

useHead(() => ({ title: `${t('auth.registerTitle')} · Feedwire` }));
useSeoMeta({ robots: 'noindex,nofollow' });

const displayName = ref('');
const email = ref('');
const password = ref('');
const confirm = ref('');
const error = ref('');
const pending = ref(false);

async function submit() {
  error.value = '';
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
    await register({
      email: email.value.trim(),
      password: password.value,
      displayName: displayName.value.trim(),
    });
    await navigateTo('/reader');
  } catch (err) {
    error.value = err?.data?.error ?? err?.statusMessage ?? t('auth.errorRegister');
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="mx-auto flex max-w-[420px] flex-col px-4 py-12 sm:px-6 sm:py-16">
    <h1 class="font-display text-3xl leading-tight font-medium">
      {{ t('auth.registerTitle') }}
    </h1>
    <p class="mt-2 text-sm leading-relaxed text-muted-foreground">
      {{ t('auth.registerSubtitle') }}
    </p>

    <form class="mt-7 flex flex-col gap-4" @submit.prevent="submit">
      <div class="flex flex-col gap-2">
        <label for="name" class="text-[13px] font-medium text-muted-foreground">
          {{ t('auth.displayName') }}
          <span class="font-normal">{{ t('auth.optional') }}</span>
        </label>
        <Input id="name" v-model="displayName" autocomplete="nickname" placeholder="Ada" />
      </div>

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
        <label for="password" class="text-[13px] font-medium text-muted-foreground">
          {{ t('auth.password') }}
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
          {{ t('auth.confirm') }}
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
        {{ pending ? t('auth.creating') : t('action.createAccount') }}
      </Button>
    </form>

    <p class="mt-6 text-center text-[13px] text-muted-foreground">
      {{ t('auth.alreadyRegistered') }}
      <NuxtLink to="/login" class="font-medium text-primary hover:underline">
        {{ t('auth.signInLink') }}
      </NuxtLink>
    </p>
  </div>
</template>
