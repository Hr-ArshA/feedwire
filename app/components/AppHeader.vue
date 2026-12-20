<script setup>
import { LogOut, Rss } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const { user, logout } = useAuth();
const { t } = useI18n();
const route = useRoute();

const isAdmin = computed(() => user.value?.role === 'admin');
const path = computed(() => route.path);

const links = computed(() => {
  const items = [
    { to: '/', label: t('nav.home'), active: path.value === '/' || path.value === '/reader' },
    { to: '/explore', label: t('nav.explore'), active: path.value.startsWith('/explore') },
    { to: '/saved', label: t('nav.offline'), active: path.value.startsWith('/saved') },
    { to: '/settings', label: t('nav.settings'), active: path.value.startsWith('/settings') },
  ];
  if (isAdmin.value) {
    items.push({
      to: '/admin',
      label: t('nav.admin'),
      active: path.value.startsWith('/admin'),
    });
  }
  return items;
});

function linkClass(active) {
  return cn(
    'relative inline-flex h-9 items-center rounded-md px-3 text-sm transition-colors duration-150 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40',
    active
      ? "text-foreground after:absolute after:start-3 after:bottom-1 after:h-0.5 after:w-2 after:bg-primary after:content-['']"
      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
  );
}
</script>

<template>
  <header class="sticky top-0 z-30 border-b bg-background print:hidden">
    <div class="mx-auto flex h-14 max-w-[1200px] items-center gap-3 px-4 sm:px-6">
      <NuxtLink
        to="/"
        class="flex shrink-0 items-center gap-2 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
      >
        <Rss class="size-4 text-primary" aria-hidden="true" />
        <span class="font-display text-lg leading-none font-medium">Feedwire</span>
      </NuxtLink>

      <nav
        class="ms-2 hidden items-center gap-0.5 sm:flex"
        :aria-label="t('nav.primary')"
      >
        <NuxtLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          :class="linkClass(link.active)"
          :aria-current="link.active ? 'page' : undefined"
        >
          {{ link.label }}
        </NuxtLink>
      </nav>

      <div class="ms-auto flex items-center gap-1.5">
        <template v-if="user">
          <span
            class="hidden max-w-[180px] truncate text-xs text-muted-foreground md:inline"
          >
            {{ user.displayName || user.email }}
          </span>
          <Button variant="ghost" size="sm" @click="logout">
            <LogOut />
            <span class="hidden sm:inline">{{ t('action.signOut') }}</span>
            <span class="sr-only sm:hidden">{{ t('action.signOut') }}</span>
          </Button>
        </template>
        <template v-else>
          <Button variant="ghost" size="sm" as-child>
            <NuxtLink to="/login">{{ t('action.signIn') }}</NuxtLink>
          </Button>
          <Button size="sm" as-child>
            <NuxtLink to="/register">{{ t('action.createAccount') }}</NuxtLink>
          </Button>
        </template>
      </div>
    </div>
  </header>
</template>
