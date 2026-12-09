<script setup>
import 'vue-sonner/style.css'
import AppFooter from '@/components/layout/AppFooter.vue'
import NavBar from '@/components/layout/NavBar.vue'
import { Toaster } from '@/components/ui/sonner'
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <NavBar />
    <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <RouterView v-slot="{ Component, route }">
        <!-- Cada página entra com um pequeno deslize -->
        <div :key="route.name" class="animate-in fade-in slide-in-from-bottom-2 duration-300">
          <component :is="Component" />
        </div>
      </RouterView>
    </main>
    <AppFooter />
    <!-- Avisos: convites para revanches e desafios -->
    <Toaster position="bottom-right" :toast-options="{ style: { fontFamily: 'var(--font-sans)' } }" />
  </div>
</template>
