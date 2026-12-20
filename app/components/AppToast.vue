<script setup>
import { cn } from '@/lib/utils';

const props = defineProps({
  message: { type: String, default: '' },
  type: { type: String, default: 'info' },
});
</script>

<template>
  <Transition
    enter-active-class="transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
    enter-from-class="translate-y-2 opacity-0"
    leave-active-class="transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
    leave-to-class="translate-y-2 opacity-0"
  >
    <div
      v-if="props.message"
      role="status"
      aria-live="polite"
      :class="
        cn(
          'fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-lg border bg-popover px-4 py-2.5 text-sm text-popover-foreground shadow-lg lg:bottom-6',
          props.type === 'error' && 'border-destructive/40 text-destructive'
        )
      "
    >
      {{ props.message }}
    </div>
  </Transition>
</template>
