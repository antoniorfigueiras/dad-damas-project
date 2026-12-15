<script setup>
import { computed } from 'vue'
import { Badge } from '@/components/ui/badge'
import { avatarUrl } from '@/lib/avatar'
import BotFace from '@/components/game/BotFace.vue'
import { clockHands, flagAngle, formatClock } from '@/lib/gameClient'
import { pieceSvg } from '@/lib/shop'
import { useAuthStore } from '@/stores/auth'

const props = defineProps({
  color: { type: String, required: true },
  player: { type: Object, default: null },
  clockMs: { type: Number, default: null },
  isActiveTurn: { type: Boolean, default: false },
  isMe: { type: Boolean, default: false },
  ratingChange: { type: Number, default: null },
  // Peças do adversário que este jogador já capturou
  captured: { type: Number, default: 0 },
  // Perdeu por tempo
  flagged: { type: Boolean, default: false },
})

// Só as palavras que começam por letra ("Sr. Fonseca" dá "SF", "(nível)" não conta)
const initials = computed(() =>
  (props.player?.name ?? '?')
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w))
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join(''),
)

const photo = computed(() => avatarUrl(props.player))

// As peças desenhadas com o conjunto escolhido no Perfil, como no tabuleiro
const authStore = useAuthStore()
const piece = (c) => pieceSvg(authStore.user?.custom?.pieces ?? 'classicas', c)
</script>

<template>
  <!-- Plaquinha da mesa: foto como no cartão de sócio, a cor das peças e as capturadas ao lado -->
  <div class="flex items-center gap-2.5 py-1">
    <span
      class="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-[2px] border border-[#d3c6ab] bg-card p-0.5 font-heading text-sm font-bold text-ink-soft shadow-[0_1px_0_#cdbfa3]"
    >
      <img v-if="photo" :src="photo" :alt="player.name" class="size-full object-cover" />
      <BotFace v-else-if="player?.bot" :level="player.botLevel ?? 2" class="size-full" />
      <template v-else>{{ initials || '?' }}</template>
    </span>
    <span class="size-5 shrink-0" aria-hidden="true" v-html="piece(color)" />
    <span class="truncate font-heading text-[15px] font-semibold">{{
      player?.name ?? 'À espera…'
    }}</span>
    <span v-if="player?.rating" class="text-sm text-muted-foreground">{{ player.rating }}</span>
    <span
      v-if="ratingChange !== null"
      class="text-sm font-semibold"
      :class="ratingChange >= 0 ? 'text-moss' : 'text-brick'"
    >
      {{ ratingChange >= 0 ? '+' : '' }}{{ ratingChange }}
    </span>
    <span v-if="isMe" class="rotulo">tu</span>
    <Badge v-if="player && !player.connected" variant="destructive">ausente</Badge>

    <div class="ml-auto flex items-center gap-3">
      <!-- Peças capturadas -->
      <div
        v-if="captured"
        class="flex"
        :title="`${captured} ${captured === 1 ? 'peça capturada' : 'peças capturadas'}`"
      >
        <span
          v-for="i in captured"
          :key="i"
          class="-ml-2.5 size-5 first:ml-0"
          aria-hidden="true"
          v-html="piece(color === 'w' ? 'b' : 'w')"
        />
      </div>
      <!-- Em ecrãs pequenos o relógio fica aqui, numa plaquinha com um mostrador pequeno;
           nos grandes há o relógio de clube. Quem espera tem a plaquinha creme, como o botão carregado -->
      <span
        v-if="clockMs !== null"
        class="flex items-center gap-1.5 rounded-[2px] py-0.5 pr-2 pl-1 font-mono text-lg font-bold tabular-nums lg:hidden"
        :class="
          isActiveTurn
            ? clockMs < 10000
              ? 'pisca bg-brick text-white'
              : 'bg-[radial-gradient(circle_at_35%_30%,#f3dc9c,#c99a3e_60%,#8a6420)] text-[#1c1915] shadow-[0_1px_0_#5a3a1a]'
            : flagged
              ? 'bg-[#e6dac2] text-brick shadow-[inset_0_1px_2px_rgba(60,40,10,.2)]'
              : 'bg-[#e6dac2] text-[#5a4c38] shadow-[inset_0_1px_2px_rgba(60,40,10,.2)]'
        "
      >
        <svg viewBox="0 0 24 24" class="size-6 shrink-0 overflow-visible" aria-hidden="true">
          <circle cx="12" cy="12" r="10.5" fill="#fbf6ea" stroke="#a87b2c" stroke-width="1.6" />
          <path d="M12 3.2v2M20.8 12h-2M12 20.8v-2M3.2 12h2" stroke="#2b2620" stroke-width="1.2" />
          <g :transform="`rotate(${clockHands(clockMs).h} 12 12)`">
            <path d="M11 13 12 7l1 6z" fill="#1c1915" />
          </g>
          <g :transform="`rotate(${clockHands(clockMs).m} 12 12)`">
            <path d="M11.3 13.5 12 4.5l.7 9z" fill="#1c1915" />
          </g>
          <line
            v-if="isActiveTurn"
            x1="12"
            y1="13.5"
            x2="12"
            y2="4"
            stroke="#c0392b"
            stroke-width=".6"
            :transform="`rotate(${clockHands(clockMs).s} 12 12)`"
          />
          <!-- Bandeira -->
          <g
            class="bandeira"
            :style="{
              transform: `rotate(${flagAngle(clockMs, flagged)}deg)`,
              transformOrigin: '13px 5px',
            }"
          >
            <path d="M13 5V0.5" stroke="#2b2620" stroke-width=".7" />
            <path d="M13 0.5l3.5 1.4-3.5 1.4z" fill="#c0392b" />
          </g>
        </svg>
        {{ formatClock(clockMs) }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.bandeira {
  transition: transform 0.5s cubic-bezier(0.5, 0, 0.7, 1.4);
}
@media (prefers-reduced-motion: reduce) {
  .bandeira {
    transition: none;
  }
}
</style>
