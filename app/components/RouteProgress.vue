<script setup>
const { isLoading } = useLoadingIndicator();
const { t } = useI18n();
</script>

<template>
  <div
    v-if="isLoading"
    role="progressbar"
    :aria-label="t('router.loading')"
    class="fixed inset-x-0 top-0 z-50 h-0.5 bg-primary print:hidden"
  />
</template>
