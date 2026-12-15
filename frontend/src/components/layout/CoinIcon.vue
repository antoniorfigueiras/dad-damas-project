<script setup>
import { useId } from 'vue'

// Ids do gradiente, um por moeda
const id = useId()
</script>

<template>
  <!-- Uma Coroa: moeda dourada com a coroa cunhada e a borda serrilhada -->
  <span aria-hidden="true" class="inline-block size-4 shrink-0">
    <svg viewBox="0 0 32 32" class="block size-full overflow-visible">
      <defs>
        <radialGradient :id="id" cx=".36" cy=".3" r=".8">
          <stop offset="0" stop-color="#fff1bf" />
          <stop offset=".55" stop-color="#e6b955" />
          <stop offset="1" stop-color="#a9782a" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16.6" r="15.2" fill="#8a5f1c" opacity=".55" />
      <circle cx="16" cy="16" r="15.2" :fill="`url(#${id})`" />
      <circle
        cx="16"
        cy="16"
        r="14.3"
        fill="none"
        stroke="#8a5f1c"
        stroke-width="1.3"
        stroke-dasharray=".8 .75"
        opacity=".55"
      />
      <circle
        cx="16"
        cy="16"
        r="12.1"
        fill="none"
        stroke="#8a5f1c"
        stroke-width=".8"
        opacity=".55"
      />
      <circle
        cx="16"
        cy="16.5"
        r="12.1"
        fill="none"
        stroke="#fff4cc"
        stroke-width=".6"
        opacity=".8"
      />
      <!-- A coroa, com a luz por baixo a dar relevo -->
      <g fill="#fff4cc" opacity=".85" transform="translate(0 .6)">
        <path d="M9.6 20.2 8.7 12.6l3.9 3.3L16 10.4l3.4 5.5 3.9-3.3-.9 7.6z" />
        <rect x="9.6" y="20.6" width="12.8" height="2.3" rx=".5" />
      </g>
      <g fill="#8a5f1c">
        <path d="M9.6 20.2 8.7 12.6l3.9 3.3L16 10.4l3.4 5.5 3.9-3.3-.9 7.6z" />
        <rect x="9.6" y="20.6" width="12.8" height="2.3" rx=".5" />
        <circle cx="8.7" cy="12" r="1.2" />
        <circle cx="16" cy="9.7" r="1.3" />
        <circle cx="23.3" cy="12" r="1.2" />
      </g>
    </svg>
  </span>
</template>
