<script setup>
import { computed, onMounted } from 'vue'
import { RotateCcwIcon, XIcon } from '@lucide/vue'
import ResultStamp from '@/components/layout/ResultStamp.vue'
import { Button } from '@/components/ui/button'
import { REASONS } from '@/lib/gameClient'
import { playSound } from '@/lib/sounds'

// Resultado por cima do tabuleiro, quando o jogo acaba
const props = defineProps({
  game: { type: Object, required: true },
  myColor: { type: String, default: null },
  stakesText: { type: String, default: '' },
  canRematch: { type: Boolean, default: false },
  rematchBusy: { type: Boolean, default: false },
  backLink: { type: Object, required: true },
})

const emit = defineEmits(['close', 'rematch'])

const result = computed(() => props.game.result)
const won = computed(() => props.myColor && result.value.winner === props.myColor)
const lost = computed(() => props.myColor && result.value.winner && !won.value)

// Carimbo por cima do título, só para quem jogou
const stamp = computed(() => {
  if (won.value) return { kind: 'win', text: 'Vitória' }
  if (lost.value) return { kind: 'loss', text: 'Derrota' }
  if (props.myColor && !result.value.winner) return { kind: 'draw', text: 'Empate' }
  return null
})
// O baque do carimbo quando ele bate no cartão (a animação dura 250 ms)
onMounted(() => stamp.value && playSound('stamp', 0.2))

const title = computed(() => {
  const winner = result.value.winner
  if (!winner) return 'Empate'
  if (props.myColor) return won.value ? 'Ganhaste!' : 'Perdeste'
  return `${props.game.players[winner]?.name ?? (winner === 'w' ? 'Brancas' : 'Pretas')} venceu`
})

const reason = computed(() => {
  const text = REASONS[result.value.reason] ?? result.value.reason ?? ''
  return text.charAt(0).toUpperCase() + text.slice(1)
})

const ratingText = computed(() => {
  const change = props.myColor ? props.game.ratingChange?.[props.myColor] : null
  if (change === null || change === undefined) return ''
  return `Rating ${change > 0 ? '+' : ''}${change}`
})
</script>

<template>
  <div
    class="absolute inset-0 z-20 flex items-center justify-center rounded-[5px] bg-[#1d2433]/50 p-6 animate-in fade-in duration-300"
  >
    <div
      class="relative w-full max-w-xs rounded-md border bg-card px-6 pt-7 pb-5 text-center shadow-[0_14px_30px_rgba(0,0,0,.3)] animate-in zoom-in-90 duration-300"
    >
      <button
        type="button"
        class="absolute top-2 right-2 rounded-md p-1 text-muted-foreground hover:text-foreground"
        aria-label="Fechar e ver o tabuleiro"
        @click="emit('close')"
      >
        <XIcon class="size-4" />
      </button>

      <ResultStamp v-if="stamp" :kind="stamp.kind" class="mb-3 text-sm">{{
        stamp.text
      }}</ResultStamp>
      <h3 class="text-3xl font-bold" :class="won ? 'text-primary' : ''">{{ title }}</h3>
      <p class="mt-1 text-sm text-muted-foreground">{{ reason }}</p>
      <p v-if="ratingText || stakesText" class="mt-3 text-sm font-medium">
        {{ [ratingText, stakesText].filter(Boolean).join(' · ') }}
      </p>

      <div class="mt-5 flex flex-col gap-2">
        <Button v-if="canRematch" :disabled="rematchBusy" @click="emit('rematch')">
          <RotateCcwIcon /> Desforra
        </Button>
        <Button variant="outline" as-child>
          <RouterLink :to="backLink">
            {{ game.tournament ? 'Voltar ao torneio' : 'Voltar ao lobby' }}
          </RouterLink>
        </Button>
        <Button variant="ghost" size="sm" @click="emit('close')">Ver o tabuleiro</Button>
      </div>
    </div>
  </div>
</template>
