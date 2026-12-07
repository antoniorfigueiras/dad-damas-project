<script setup>
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { SwordsIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { useGameStore } from '@/stores/game'
import { TIME_CONTROLS, OPENINGS } from '@/lib/gameClient'

const props = defineProps({
  user: { type: Object, required: true },
})

const emit = defineEmits(['close'])

const router = useRouter()
const gameStore = useGameStore()

const mode = ref('casual')
const timeIndex = ref(1)
const color = ref('random')
const opening = ref('free')
const busy = ref(false)
const error = ref('')

const selectClass =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

// Jogos competitivos têm sempre relógio
watch(mode, (m) => {
  if (m === 'ranked' && !TIME_CONTROLS[timeIndex.value].value) timeIndex.value = 1
})

async function send() {
  busy.value = true
  error.value = ''
  const res = await gameStore.challenge(props.user.id, {
    mode: mode.value,
    timeControl: TIME_CONTROLS[timeIndex.value].value,
    color: color.value,
    opening: mode.value === 'casual' ? opening.value : 'free',
  })
  busy.value = false
  if (res.ok) router.push({ name: 'game', params: { id: res.gameId } })
  else error.value = res.error
}
</script>

<template>
  <form class="space-y-3 rounded-md border p-4" @submit.prevent="send">
    <p class="text-sm font-medium">Desafiar {{ user.name }} para um jogo</p>
    <div class="grid gap-3 sm:grid-cols-2">
      <div class="space-y-1">
        <Label for="ch-mode">Modo</Label>
        <select id="ch-mode" v-model="mode" :class="selectClass">
          <option value="casual">Casual</option>
          <option value="ranked">Competitivo</option>
        </select>
      </div>
      <div class="space-y-1">
        <Label for="ch-time">Tempo</Label>
        <select id="ch-time" v-model="timeIndex" :class="selectClass">
          <option
            v-for="(tc, i) in TIME_CONTROLS"
            :key="tc.label"
            :value="i"
            :disabled="mode === 'ranked' && !tc.value"
          >
            {{ tc.label }}
          </option>
        </select>
      </div>
      <div class="space-y-1">
        <Label for="ch-color">Jogar com</Label>
        <select id="ch-color" v-model="color" :class="selectClass">
          <option value="random">Aleatório</option>
          <option value="w">Brancas</option>
          <option value="b">Pretas</option>
        </select>
      </div>
      <div v-if="mode === 'casual'" class="space-y-1">
        <Label for="ch-opening">Abertura</Label>
        <select id="ch-opening" v-model="opening" :class="selectClass">
          <option v-for="o in OPENINGS" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </div>
    </div>
    <p v-if="mode === 'ranked'" class="text-xs text-muted-foreground">
      Os dois pagam a inscrição e o jogo conta para o rating.
    </p>
    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
    <div class="flex gap-2">
      <Button type="submit" size="sm" :disabled="busy"><SwordsIcon /> Enviar desafio</Button>
      <Button type="button" size="sm" variant="ghost" @click="emit('close')">Cancelar</Button>
    </div>
  </form>
</template>
