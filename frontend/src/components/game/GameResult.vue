<script setup>
import { computed, onMounted } from 'vue'
import { Button } from '@/components/ui/button'
import { REASONS } from '@/lib/gameClient'
import { pieceSvg } from '@/lib/shop'
import { playSound } from '@/lib/sounds'
import { useAuthStore } from '@/stores/auth'

// Resultado por cima do tabuleiro, quando o jogo acaba: uma ficha do clube com o marcador,
// o carimbo e as contas de rating e Coroas
const props = defineProps({
  game: { type: Object, required: true },
  myColor: { type: String, default: null },
  canRematch: { type: Boolean, default: false },
  rematchBusy: { type: Boolean, default: false },
  backLink: { type: Object, required: true },
})

const emit = defineEmits(['close', 'rematch'])

const authStore = useAuthStore()
const piece = (c) => pieceSvg(authStore.user?.custom?.pieces ?? 'classicas', c)
const name = (c) => props.game.players[c]?.name ?? (c === 'w' ? 'Brancas' : 'Pretas')

const result = computed(() => props.game.result)
const won = computed(() => props.myColor && result.value.winner === props.myColor)
const lost = computed(() => props.myColor && result.value.winner && !won.value)

// Marcador como nas folhas de jogo: brancas primeiro
const score = computed(() => {
  const winner = result.value.winner
  if (!winner) return '½ – ½'
  return winner === 'w' ? '1 – 0' : '0 – 1'
})

// Carimbo cheio por cima do título, só para quem jogou
const stamp = computed(() => {
  if (won.value) return { cls: 'bg-moss', text: 'Vitória' }
  if (lost.value) return { cls: 'bg-brick', text: 'Derrota' }
  if (props.myColor && !result.value.winner) return { cls: 'bg-primary', text: 'Empate' }
  return null
})
// O baque do carimbo quando ele bate no cartão (a animação dura 250 ms)
onMounted(() => stamp.value && playSound('stamp', 0.2))

const title = computed(() => {
  const winner = result.value.winner
  if (!winner) return 'Empate'
  if (props.myColor) return won.value ? 'Ganhaste!' : 'Perdeste'
  return `${name(winner)} venceu`
})

const reason = computed(() => {
  const text = REASONS[result.value.reason] ?? result.value.reason ?? ''
  return text.charAt(0).toUpperCase() + text.slice(1)
})

// Contas de quem jogou: rating e Coroas (recebidas, perdidas ou devolvidas)
const accounts = computed(() => {
  if (!props.myColor) return []
  const list = []
  const change = props.game.ratingChange?.[props.myColor]
  if (change !== null && change !== undefined) {
    list.push({ label: 'Rating', value: `${change > 0 ? '+' : ''}${change}` })
  }
  const stakes = props.game.stakes
  if (stakes) {
    const value = won.value ? `+${stakes.prize}` : lost.value ? `−${stakes.entryFee}` : 'devolvida'
    list.push({ label: stakes.currency, value })
  }
  return list
})
</script>

<template>
  <div
    class="absolute inset-0 z-20 flex items-center justify-center rounded-[5px] bg-[#1d2433]/30 p-6 animate-in fade-in duration-300"
  >
    <div
      class="papel relative w-full max-w-xs -rotate-1 pb-4 text-center shadow-[0_1px_0_#cdbfa3,0_18px_30px_-12px_rgba(40,30,10,.55)] animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div class="ficha-titulo flex items-center justify-between text-left">
        <h3>Resultado</h3>
        <button
          type="button"
          class="px-0.5 text-xl leading-none text-muted-foreground hover:text-foreground"
          aria-label="Fechar e ver o tabuleiro"
          @click="emit('close')"
        >
          ×
        </button>
      </div>

      <!-- Marcador: quem jogou com cada cor e o resultado escrito à mão -->
      <div
        class="mx-4 mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 border-b border-dashed border-[#d3c6ab] pb-2.5 font-heading text-sm font-semibold"
      >
        <span class="flex min-w-0 items-center gap-1.5">
          <span class="size-4 shrink-0" v-html="piece('w')" />
          <span class="truncate">{{ name('w') }}</span>
        </span>
        <span class="font-hand text-[1.7rem] leading-none font-bold text-primary">{{ score }}</span>
        <span class="flex min-w-0 items-center justify-end gap-1.5">
          <span class="truncate">{{ name('b') }}</span>
          <span class="size-4 shrink-0" v-html="piece('b')" />
        </span>
      </div>

      <span
        v-if="stamp"
        class="carimbo mt-4 inline-block -rotate-4 rounded-[3px] px-4 pt-1.5 pb-1 font-bold tracking-[.2em] text-white uppercase shadow-[0_2px_4px_-1px_rgba(0,0,0,.3)] outline-[1.5px] -outline-offset-[3.5px] outline-white/75"
        :class="stamp.cls"
      >
        {{ stamp.text }}
      </span>
      <h3 class="mt-2 text-3xl font-bold" :class="won ? 'text-primary' : ''">{{ title }}</h3>
      <p class="mt-0.5 text-sm text-muted-foreground">{{ reason }}</p>

      <dl v-if="accounts.length" class="mt-3.5 flex justify-center gap-8">
        <div v-for="a in accounts" :key="a.label">
          <dt class="rotulo">{{ a.label }}</dt>
          <dd class="font-hand text-[1.35rem] leading-tight font-bold text-primary">
            {{ a.value }}
          </dd>
        </div>
      </dl>

      <div class="mx-4 mt-4">
        <Button v-if="canRematch" class="w-full" :disabled="rematchBusy" @click="emit('rematch')">
          Desforra
        </Button>
        <p
          class="mt-3 flex justify-center gap-2.5 text-sm text-muted-foreground [&_a,&_button]:text-primary [&_a,&_button]:underline [&_a,&_button]:decoration-dotted [&_a,&_button]:underline-offset-4 [&_a:hover,&_button:hover]:decoration-solid"
        >
          <RouterLink :to="backLink">
            {{ game.tournament ? 'Voltar ao torneio' : 'Voltar ao lobby' }}
          </RouterLink>
          <span>·</span>
          <button type="button" @click="emit('close')">Ver o tabuleiro</button>
        </p>
      </div>
    </div>
  </div>
</template>
