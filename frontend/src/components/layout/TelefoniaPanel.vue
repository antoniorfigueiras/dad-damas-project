<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  PauseIcon,
  PlayIcon,
  RadioIcon,
  SkipForwardIcon,
  Volume2Icon,
  VolumeXIcon,
} from '@lucide/vue'
import { AMBIENCES, ambience, setAmbience } from '@/lib/ambience'
import { AMBIENCE_CREDITS } from '@/lib/ambienceScenes'
import { currentTrack, music, nextTrack, pauseMusic, playMusic } from '@/lib/radio'
import { playSound, soundOn, soundVolume, toggleSound } from '@/lib/sounds'

// Telefonia: música, sons de ambiente e sons do jogo, num painel aberto a partir da barra de cima
const open = ref(false)
const panel = ref(null)

const OPTIONS = [
  { value: '', label: 'Desligado' },
  ...AMBIENCES.map((a) => ({ value: a.id, label: a.label })),
]
const scene = computed({
  get: () => ambience.scene ?? '',
  set: (id) => setAmbience(id || null),
})
// Misturador: cada linha tem mute e volume; o mute guarda o volume que lá estava
const MIXER = [
  {
    label: 'Música',
    muted: () => music.muted,
    mute: () => (music.muted = !music.muted),
    volume: () => music.volume,
    set: (v) => {
      music.volume = v
      music.muted = false
    },
  },
  {
    label: 'Ambiente',
    muted: () => ambience.muted,
    mute: () => (ambience.muted = !ambience.muted),
    volume: () => ambience.volume,
    set: (v) => {
      ambience.volume = v
      ambience.muted = false
    },
  },
  {
    label: 'Efeitos',
    muted: () => !soundOn.value,
    mute: toggleSound,
    volume: () => soundVolume.value,
    set: (v) => {
      soundVolume.value = v
      if (!soundOn.value) toggleSound()
    },
    // Ao largar o volume ouve-se um lance, para se saber como fica
    preview: () => playSound('move'),
  },
]

const onAir = computed(() => music.playing || !!ambience.scene)

// Fecha ao carregar fora do painel
function outside(event) {
  if (open.value && panel.value && !panel.value.contains(event.target)) open.value = false
}
onMounted(() => document.addEventListener('pointerdown', outside))
onUnmounted(() => document.removeEventListener('pointerdown', outside))
</script>

<template>
  <div ref="panel" class="relative">
    <button
      type="button"
      class="relative flex items-center hover:text-foreground"
      :class="onAir ? 'text-primary' : ''"
      title="Telefonia: música e sons de ambiente"
      @click="open = !open"
    >
      <RadioIcon class="size-5" />
      <span
        v-if="onAir"
        class="absolute -top-0.5 -right-1 size-2 rounded-full bg-gold"
        aria-hidden="true"
      />
    </button>

    <div
      v-if="open"
      class="absolute top-full right-0 z-50 mt-3 w-80 max-w-[calc(100vw-2rem)] animate-in rounded-md border bg-card p-4 text-sm text-foreground shadow-[0_12px_30px_rgba(20,30,60,.2)] duration-150 fade-in"
    >
      <p class="font-heading text-lg font-bold">Telefonia</p>

      <!-- Música -->
      <div class="mt-3 space-y-2 border-t pt-3">
        <p class="text-[13px] font-semibold text-ink-soft">Guitarra portuguesa</p>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-white"
            :title="music.playing ? 'Pausa' : 'Tocar'"
            @click="music.playing ? pauseMusic() : playMusic()"
          >
            <component :is="music.playing ? PauseIcon : PlayIcon" class="size-4" />
          </button>
          <div class="min-w-0 flex-1">
            <p class="truncate font-semibold">{{ currentTrack().title }}</p>
            <p class="text-xs text-muted-foreground">Alexandre Bateiras</p>
          </div>
          <button
            type="button"
            class="rounded p-1.5 text-ink-soft hover:text-foreground"
            title="Seguinte"
            @click="nextTrack"
          >
            <SkipForwardIcon class="size-4" />
          </button>
        </div>
      </div>

      <!-- Ambiente -->
      <div class="mt-3 space-y-2 border-t pt-3">
        <p class="text-[13px] font-semibold text-ink-soft">Som de ambiente</p>
        <!-- Seis opções: em grelha de 3, para caberem no painel -->
        <div
          role="radiogroup"
          aria-label="Som de ambiente"
          class="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-input bg-[#ddd3bf]"
        >
          <button
            v-for="o in OPTIONS"
            :key="o.value"
            type="button"
            role="radio"
            :aria-checked="scene === o.value"
            class="px-2 py-1.5 text-sm whitespace-nowrap transition-colors"
            :class="
              scene === o.value
                ? 'bg-primary font-semibold text-primary-foreground'
                : 'bg-white text-ink-soft hover:bg-accent'
            "
            @click="scene = o.value"
          >
            {{ o.label }}
          </button>
        </div>
      </div>

      <!-- Volumes -->
      <div class="mt-3 space-y-1.5 border-t pt-3">
        <p class="text-[13px] font-semibold text-ink-soft">Volumes</p>
        <div v-for="row in MIXER" :key="row.label" class="flex items-center gap-2">
          <span class="w-16 text-xs text-muted-foreground">{{ row.label }}</span>
          <button
            type="button"
            class="rounded p-1 text-ink-soft hover:text-foreground"
            :title="row.muted() ? 'Ligar o som' : 'Sem som'"
            @click="row.mute()"
          >
            <component :is="row.muted() ? VolumeXIcon : Volume2Icon" class="size-4" />
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            class="flex-1 accent-primary"
            :class="row.muted() ? 'opacity-40' : ''"
            :value="row.volume()"
            :aria-label="`Volume: ${row.label}`"
            @input="row.set(Number($event.target.value))"
            @change="row.preview?.()"
          />
        </div>
      </div>

      <details class="mt-3 border-t pt-2 text-xs text-muted-foreground">
        <summary class="cursor-pointer">Créditos</summary>
        <p class="mt-2">
          Música: Alexandre Bateiras, "Canções da Lua Nova",
          <a
            class="underline"
            href="https://freemusicarchive.org/music/Alexandre_Bateiras/Canes_da_Lua_Nova/"
            target="_blank"
            rel="noopener"
            >Free Music Archive</a
          >,
          <a
            class="underline"
            href="https://creativecommons.org/licenses/by-nc-nd/3.0/"
            target="_blank"
            rel="noopener"
            >CC BY-NC-ND 3.0</a
          >. Convertida para AAC a 64 kbps, sem outras alterações.
        </p>
        <p class="mt-2">Sons de ambiente (Freesound e YouTube):</p>
        <ul class="mt-1 space-y-0.5">
          <li v-for="c in AMBIENCE_CREDITS" :key="c.url">
            <a class="underline" :href="c.url" target="_blank" rel="noopener">{{ c.title }}</a>
            de {{ c.author }}, {{ c.licence }}
          </li>
        </ul>
      </details>
    </div>
  </div>
</template>
