<script setup>
// Separadores da área de administração (os pontos 18–20 acrescentam aqui os seus)
import { useRoute } from 'vue-router'

const route = useRoute()

const tabs = [
  { to: '/admin/users', label: 'Utilizadores' },
  { to: '/admin/stats', label: 'Estatísticas' },
  { to: '/admin/finance', label: 'Finanças' },
  { to: '/admin/settings', label: 'Configuração' },
  { to: '/admin/logs', label: 'Registo de ações' },
]

const isActive = (tab) => route.path.startsWith(tab.to)
</script>

<template>
  <div class="mb-6">
    <h2 class="text-2xl font-semibold">Administração</h2>
    <nav class="mt-3 flex flex-wrap gap-1 border-b-2 border-foreground">
      <RouterLink
        v-for="tab in tabs"
        :key="tab.to"
        :to="tab.to"
        class="-mb-0.5 rounded-t-md border-2 px-3 py-1.5 text-sm font-semibold"
        :class="
          isActive(tab)
            ? 'border-foreground border-b-background bg-background'
            : 'border-transparent text-muted-foreground hover:text-foreground'
        "
      >
        {{ tab.label }}
      </RouterLink>
    </nav>
  </div>
</template>
