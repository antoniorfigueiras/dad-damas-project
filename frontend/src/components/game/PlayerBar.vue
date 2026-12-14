<script setup>
import { computed } from 'vue'
import { FlagIcon } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { avatarUrl } from '@/lib/avatar'
import BotFace from '@/components/game/BotFace.vue'
import { formatClock } from '@/lib/gameClient'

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

const pieceClass = (c) =>
  c === 'w'
    ? 'bg-[radial-gradient(circle_at_35%_30%,#fffdf6,#e6d8b8)] shadow-[0_1px_0_#b39d73]'
    : 'bg-[radial-gradient(circle_at_35%_30%,#4b4642,#161412)] shadow-[0_1px_0_#000]'
</script>

<template>
  <div class="flex items-center gap-2.5 py-1">
    <span
      class="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border border-input bg-secondary text-sm font-bold text-ink-soft"
    >
      <img v-if="photo" :src="photo" :alt="player.name" class="size-full object-cover" />
      <BotFace v-else-if="player?.bot" :level="player.botLevel ?? 2" class="size-full" />
      <template v-else>{{ initials || '?' }}</template>
    </span>
    <span class="size-4 shrink-0 rounded-full" :class="pieceClass(color)" />
    <span class="truncate font-semibold">{{ player?.name ?? 'À espera…' }}</span>
    <span v-if="player?.rating" class="text-sm text-muted-foreground">{{ player.rating }}</span>
    <span
      v-if="ratingChange !== null"
      class="text-sm font-semibold"
      :class="ratingChange >= 0 ? 'text-moss' : 'text-brick'"
    >
      {{ ratingChange >= 0 ? '+' : '' }}{{ ratingChange }}
    </span>
    <span v-if="isMe" class="text-sm text-muted-foreground">tu</span>
    <Badge v-if="player && !player.connected" variant="destructive">ausente</Badge>

    <div class="ml-auto flex items-center gap-3">
      <!-- Peças capturadas -->
      <div
        v-if="captured"
        :data-tray="color"
        class="flex -space-x-1.5"
        :title="`${captured} ${captured === 1 ? 'peça capturada' : 'peças capturadas'}`"
      >
        <span
          v-for="i in captured"
          :key="i"
          class="size-3.5 rounded-full"
          :class="pieceClass(color === 'w' ? 'b' : 'w')"
        />
      </div>
      <!-- Em ecrãs pequenos o relógio fica aqui; nos grandes há o relógio de xadrez -->
      <FlagIcon v-if="flagged && clockMs !== null" class="size-4 text-brick lg:hidden" />
      <span
        v-if="clockMs !== null"
        class="rounded-[3px] px-2 py-0.5 font-mono text-lg font-bold tabular-nums lg:hidden"
        :class="
          isActiveTurn
            ? clockMs < 10000
              ? 'pisca bg-brick text-white'
              : 'bg-[#1a1c17] text-[#d6f5b0]'
            : 'bg-muted text-ink-soft'
        "
      >
        {{ formatClock(clockMs) }}
      </span>
    </div>
  </div>
</template>
