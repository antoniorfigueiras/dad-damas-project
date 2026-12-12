<script setup>
import { Badge } from '@/components/ui/badge'
import { formatClock } from '@/lib/gameClient'

defineProps({
  color: { type: String, required: true },
  player: { type: Object, default: null },
  clockMs: { type: Number, default: null },
  isActiveTurn: { type: Boolean, default: false },
  isMe: { type: Boolean, default: false },
  ratingChange: { type: Number, default: null },
  pieces: { type: Object, default: null },
})
</script>

<template>
  <div
    class="flex items-center justify-between rounded-xl border-2 border-foreground bg-card px-3 py-2"
  >
    <div class="flex items-center gap-2">
      <span
        class="size-4 rounded-full border"
        :class="color === 'w' ? 'bg-stone-50' : 'bg-stone-900'"
      />
      <span class="font-medium">{{ player?.name ?? 'À espera…' }}</span>
      <span v-if="player?.rating" class="text-sm text-muted-foreground">({{ player.rating }})</span>
      <span
        v-if="pieces"
        class="rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground"
        :title="`${pieces.men} peões, ${pieces.kings} damas`"
      >
        {{ pieces.total }} {{ pieces.total === 1 ? 'peça' : 'peças'
        }}<template v-if="pieces.kings"> · {{ pieces.kings }}D</template>
      </span>
      <span
        v-if="ratingChange !== null"
        class="text-sm font-medium"
        :class="ratingChange >= 0 ? 'text-emerald-600' : 'text-destructive'"
      >
        {{ ratingChange >= 0 ? '+' : '' }}{{ ratingChange }}
      </span>
      <Badge v-if="isMe" variant="secondary">tu</Badge>
      <Badge v-if="player && !player.connected" variant="destructive">ausente</Badge>
    </div>
    <span
      v-if="clockMs !== null"
      class="rounded px-2 py-0.5 font-mono text-lg tabular-nums"
      :class="
        isActiveTurn
          ? clockMs < 10000
            ? 'bg-destructive text-white'
            : 'bg-primary text-primary-foreground'
          : 'bg-muted'
      "
    >
      {{ formatClock(clockMs) }}
    </span>
  </div>
</template>
