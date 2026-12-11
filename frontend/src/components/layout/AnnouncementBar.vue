<script setup>
// Ponto 18: faixa no topo de todas as páginas com o aviso global e o modo manutenção
import { computed, onMounted } from 'vue'
import { MegaphoneIcon, WrenchIcon } from '@lucide/vue'
import { useSettingsStore } from '@/stores/settings'

const settingsStore = useSettingsStore()
const settings = computed(() => settingsStore.settings)

onMounted(() => settingsStore.load().catch(() => {}))
</script>

<template>
  <div
    v-if="settings?.maintenance"
    class="bg-brick px-4 py-2 text-center text-sm font-semibold text-white"
    role="status"
  >
    <WrenchIcon class="mr-1 inline size-4" />
    Plataforma em manutenção: não é possível começar jogos competitivos nem inscrever-se em
    torneios.
  </div>
  <div
    v-if="settings?.announcement"
    class="bg-gold/30 px-4 py-2 text-center text-sm font-semibold"
    role="status"
  >
    <MegaphoneIcon class="mr-1 inline size-4" />
    {{ settings.announcement }}
  </div>
</template>
