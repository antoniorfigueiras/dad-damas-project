<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const props = defineProps({
  history: { type: Array, default: () => [] },
  // No replay: lance atual (1 = primeiro lance) e lances clicáveis
  current: { type: Number, default: null },
  selectable: { type: Boolean, default: false },
})

const emit = defineEmits(['select'])

const moveRows = computed(() => {
  const out = []
  for (let i = 0; i < props.history.length; i += 2) {
    out.push({
      n: i / 2 + 1,
      cells: [
        { ply: i + 1, text: props.history[i] },
        { ply: i + 2, text: props.history[i + 1] ?? '' },
      ],
    })
  }
  return out
})

// Mantém o lance atual à vista na lista (só a lista faz scroll, não a página)
const list = ref(null)

watch(
  () => props.current,
  async () => {
    await nextTick()
    const el = list.value?.querySelector('[data-current]')
    if (!el) return
    const box = list.value
    if (
      el.offsetTop < box.scrollTop ||
      el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight
    ) {
      box.scrollTop = el.offsetTop - box.clientHeight / 2
    }
  },
)
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle class="text-base">Lances</CardTitle>
    </CardHeader>
    <CardContent>
      <p v-if="!moveRows.length" class="text-sm text-muted-foreground">
        Ainda sem lances. As Brancas começam.
      </p>
      <ol v-else ref="list" class="relative max-h-72 overflow-y-auto font-mono text-sm">
        <li
          v-for="row in moveRows"
          :key="row.n"
          class="grid grid-cols-[2.5rem_1fr_1fr] py-0.5 odd:bg-muted/50"
        >
          <span class="pl-1 text-muted-foreground">{{ row.n }}.</span>
          <template v-for="cell in row.cells" :key="cell.ply">
            <button
              v-if="selectable && cell.text"
              class="rounded px-1 text-left hover:bg-accent"
              :data-current="cell.ply === current || null"
              :class="
                cell.ply === current ? 'bg-primary text-primary-foreground hover:bg-primary' : ''
              "
              @click="emit('select', cell.ply)"
            >
              {{ cell.text }}
            </button>
            <!-- No jogo ao vivo o último lance fica destacado -->
            <span
              v-else-if="cell.text && cell.ply === history.length"
              :key="`last-${cell.ply}`"
              class="w-fit rounded bg-gold/50 px-1 animate-in fade-in slide-in-from-left-1 duration-300"
              >{{ cell.text }}</span
            >
            <span v-else class="px-1">{{ cell.text }}</span>
          </template>
        </li>
      </ol>
    </CardContent>
  </Card>
</template>
