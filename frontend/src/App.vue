<script setup>
import 'vue-sonner/style.css'
import ChatDock from '@/components/chat/ChatDock.vue'
import AnnouncementBar from '@/components/layout/AnnouncementBar.vue'
import AppFooter from '@/components/layout/AppFooter.vue'
import NavBar from '@/components/layout/NavBar.vue'
import { Toaster } from '@/components/ui/sonner'
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <NavBar />
    <!-- Ponto 18: aviso global e modo manutenção -->
    <AnnouncementBar />
    <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <RouterView v-slot="{ Component, route }">
        <!-- Cada página aparece devagar -->
        <div :key="route.name" class="animate-in duration-200 fade-in">
          <component :is="Component" />
        </div>
      </RouterView>
    </main>
    <AppFooter />
    <!-- Conversas com outros jogadores, no canto de todas as páginas -->
    <ChatDock />
    <!-- Avisos: convites para desforras e desafios -->
    <Toaster position="top-right" :toast-options="{ style: { fontFamily: 'var(--font-sans)' } }" />
  </div>
</template>
