<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Button } from '@/components/ui/button'
import ChoiceGroup from '@/components/layout/ChoiceGroup.vue'
import { useGameStore } from '@/stores/game'
import { TIME_CONTROLS, timeLabel } from '@/lib/gameClient'

const MODES = [
  { value: 'casual', label: 'Casual' },
  { value: 'ranked', label: 'Competitivo' },
]
const COLORS = [
  { value: 'w', label: 'Brancas' },
  { value: 'random', label: 'Ao acaso' },
  { value: 'b', label: 'Pretas' },
]
const OPENING_OPTIONS = [
  { value: 'free', label: 'Livre' },
  { value: '2-move', label: '2 lances' },
  { value: '3-move', label: '3 lances' },
]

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

const timeOptions = computed(() =>
  TIME_CONTROLS.map((tc, i) => ({
    value: i,
    label: tc.value ? timeLabel(tc.value).replace(/ /g, '') : 'Sem relógio',
    disabled: mode.value === 'ranked' && !tc.value,
  })),
)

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
  <!-- Desafio: um cartão tracejado, como um convite -->
  <form
    class="@container space-y-3 rounded-md border border-dashed border-primary/60 bg-card p-4"
    @submit.prevent="send"
  >
    <p class="font-semibold">Desafiar {{ user.name }} para um jogo</p>
    <div class="grid gap-3 @lg:grid-cols-2">
      <div class="space-y-1.5">
        <p class="text-[13px] font-semibold text-ink-soft">Modo</p>
        <ChoiceGroup v-model="mode" :options="MODES" label="Modo" />
      </div>
      <div class="space-y-1.5">
        <p class="text-[13px] font-semibold text-ink-soft">Jogar com</p>
        <ChoiceGroup v-model="color" :options="COLORS" label="Jogar com" />
      </div>
      <div class="space-y-1.5">
        <p class="text-[13px] font-semibold text-ink-soft">Ritmo</p>
        <ChoiceGroup v-model="timeIndex" :options="timeOptions" label="Ritmo" />
      </div>
      <div v-if="mode === 'casual'" class="space-y-1.5">
        <p class="text-[13px] font-semibold text-ink-soft">Abertura</p>
        <ChoiceGroup v-model="opening" :options="OPENING_OPTIONS" label="Abertura" />
      </div>
    </div>
    <p v-if="mode === 'ranked'" class="text-xs text-muted-foreground">
      Os dois pagam a inscrição e o jogo conta para o rating.
    </p>
    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
    <div class="flex gap-2">
      <Button type="submit" size="sm" :disabled="busy">Enviar desafio</Button>
      <Button type="button" size="sm" variant="ghost" @click="emit('close')">Cancelar</Button>
    </div>
  </form>
</template>
