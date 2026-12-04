<script setup>
import NavBar from '@/components/layout/NavBar.vue'
</script>

<template>
  <div class="min-h-screen">
    <NavBar />
    <main class="mx-auto max-w-6xl px-4 py-8">
      <RouterView v-slot="{ Component, route }">
        <!-- Cada página entra com um pequeno deslize -->
        <div :key="route.name" class="animate-in fade-in slide-in-from-bottom-2 duration-300">
          <component :is="Component" />
        </div>
      </RouterView>
    </main>
  </div>
</template>
