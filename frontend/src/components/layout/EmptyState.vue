<script setup>
defineProps({
  // mesa (lobby), relogio (jogos a decorrer), folha (histórico) ou quadro (torneios)
  kind: { type: String, required: true },
})

const INK = '#6f6858'
</script>

<template>
  <!-- Página vazia: um desenho e a frase por baixo -->
  <div class="flex flex-col items-center gap-2 py-4 text-center">
    <svg viewBox="0 0 120 80" class="h-24 w-36" aria-hidden="true">
      <g :stroke="INK" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <!-- Mesa de café vazia, com o tabuleiro fechado e duas cadeiras -->
        <template v-if="kind === 'mesa'">
          <path d="M16 24 V70 M16 48 H32 V70 M16 58 H30" fill="none" />
          <path d="M104 24 V70 M104 48 H88 V70 M104 58 H90" fill="none" />
          <path d="M60 46 V72 M48 72 H72" fill="none" />
          <ellipse cx="60" cy="42" rx="26" ry="6" fill="#e8d3a6" />
          <path d="M50 40 H70 L73 44 H47 Z" fill="#8a5a36" />
        </template>

        <!-- Relógio de jogo parado, com as bandeiras em baixo -->
        <template v-else-if="kind === 'relogio'">
          <path d="M37 26 H51 V30 H37 Z M69 28 H83 V30 H69 Z" fill="#6f6858" />
          <rect x="24" y="30" width="72" height="38" rx="3" fill="#8a5a36" />
          <circle cx="44" cy="49" r="12" fill="#fffdf6" />
          <circle cx="76" cy="49" r="12" fill="#fffdf6" />
          <path d="M44 49 V41 M44 49 H49 M76 49 V41 M76 49 L80 53" fill="none" />
          <path d="M53 38 L55 44 M85 38 L87 44" fill="none" stroke="#b8432c" />
        </template>

        <!-- Folha de jogo por escrever e um lápis -->
        <template v-else-if="kind === 'folha'">
          <g transform="rotate(-3 56 40)">
            <rect x="30" y="8" width="50" height="64" fill="#fffdf6" />
            <path
              d="M33 22 H77 M33 30 H77 M33 38 H77 M33 46 H77 M33 54 H77 M33 62 H77"
              stroke="#9db3d4"
              stroke-width="1"
            />
            <path d="M41 12 V70" stroke="#e8b4a8" stroke-width="1.2" />
          </g>
          <g transform="rotate(-50 92 46)">
            <rect x="76" y="42" width="34" height="7" fill="#d9a441" />
            <path d="M76 42 L67 45.5 L76 49 Z" fill="#f0d2b0" />
          </g>
        </template>

        <!-- Quadro sem cartazes: só os pioneses e os cantos rasgados -->
        <template v-else>
          <g fill="#fffdf6" stroke-width="1.2">
            <path d="M8 8 H34 L28 18 L20 14 L14 26 L8 22 Z" />
            <path d="M86 48 H112 V72 L104 66 L100 72 L92 60 Z" />
            <path d="M52 30 H70 L66 40 L58 36 Z" />
          </g>
          <circle cx="14" cy="13" r="4" fill="#b8432c" />
          <circle cx="106" cy="54" r="4" fill="#1f4f8f" />
          <circle cx="60" cy="34" r="4" fill="#d9a441" />
        </template>
      </g>
    </svg>
    <div class="font-hand text-lg text-ink-soft">
      <slot />
    </div>
  </div>
</template>
