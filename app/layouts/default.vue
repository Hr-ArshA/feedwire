<script setup>
import { ConfigProvider } from 'reka-ui';
import { TooltipProvider } from '@/components/ui/tooltip';

const { dir } = useI18n();
</script>

<template>
  <ConfigProvider :dir="dir">
    <TooltipProvider>
      <div class="min-h-dvh bg-background text-foreground">
        <RouteProgress />
        <AppHeader />
        <slot />
      </div>
    </TooltipProvider>
  </ConfigProvider>
</template>
