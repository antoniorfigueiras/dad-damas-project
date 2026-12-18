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
  <!-- Desafio: um postal de convite, com a risca do correio e o selo -->
  <form
    class="envelope @container my-2 space-y-3 px-3.5 pb-3 leading-normal"
    @submit.prevent="send"
  >
    <div class="flex items-start justify-between gap-3 border-b border-[#e4dac6] pt-2 pb-2">
      <div class="min-w-0">
        <h3 class="font-heading text-[13px] font-bold tracking-[.12em] text-correio uppercase">
          Convite para um jogo
        </h3>
        <p class="truncate">
          <span class="rotulo mr-1.5">Para</span>
          <span class="font-hand text-lg text-primary">{{ user.name }}</span>
        </p>
      </div>
      <span class="selo selo-peca mt-1" aria-hidden="true" />
    </div>
    <div class="grid gap-3 @lg:grid-cols-2">
      <div class="space-y-1.5">
        <p class="rotulo">Modo</p>
        <ChoiceGroup v-model="mode" :options="MODES" label="Modo" />
      </div>
      <div class="space-y-1.5">
        <p class="rotulo">Jogar com</p>
        <ChoiceGroup v-model="color" :options="COLORS" label="Jogar com" />
      </div>
      <div class="space-y-1.5">
        <p class="rotulo">Ritmo</p>
        <ChoiceGroup v-model="timeIndex" :options="timeOptions" label="Ritmo" />
      </div>
      <div v-if="mode === 'casual'" class="space-y-1.5">
        <p class="rotulo">Abertura</p>
        <ChoiceGroup v-model="opening" :options="OPENING_OPTIONS" label="Abertura" />
      </div>
    </div>
    <p v-if="mode === 'ranked'" class="text-xs leading-snug text-muted-foreground">
      Os dois pagam a inscrição e o jogo conta para o rating.
    </p>
    <p v-if="error" class="text-sm leading-snug text-destructive">{{ error }}</p>
    <div class="flex items-center gap-4">
      <Button
        type="submit"
        size="sm"
        class="bg-correio shadow-[inset_0_-2px_0_var(--correio-dark)] hover:bg-correio-dark"
        :disabled="busy"
      >
        Enviar convite
      </Button>
      <button
        type="button"
        class="text-sm text-muted-foreground underline decoration-dotted underline-offset-4 hover:text-foreground"
        @click="emit('close')"
      >
        cancelar
      </button>
    </div>
  </form>
</template>
