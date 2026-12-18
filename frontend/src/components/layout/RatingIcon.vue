<script setup>
import { useId } from 'vue'

// Ids do gradiente, um por medalha
const id = useId()
</script>

<template>
  <!-- O rating: medalha do clube com fita e uma peça de damas ao centro -->
  <span aria-hidden="true" class="inline-block size-4 shrink-0">
    <svg viewBox="0 0 32 32" class="block size-full overflow-visible">
      <defs>
        <radialGradient :id="id" cx=".36" cy=".3" r=".8">
          <stop offset="0" stop-color="#fff1bf" />
          <stop offset=".55" stop-color="#e6b955" />
          <stop offset="1" stop-color="#a9782a" />
        </radialGradient>
      </defs>
      <path d="M7 0h6.5l5 12.5H12z" fill="#b8432c" />
      <path d="M25 0h-6.5l-5 12.5H20z" fill="#d0583f" />
      <path d="M9.6 0h1.3l5 12.5h-1.3zM22.4 0h-1.3l-5 12.5h1.3z" fill="#fbf3e0" />
      <circle cx="16" cy="21.6" r="9.6" fill="#8a5f1c" opacity=".5" />
      <circle cx="16" cy="21" r="9.6" :fill="`url(#${id})`" />
      <circle cx="16" cy="21" r="7.6" fill="none" stroke="#8a5f1c" stroke-width=".8" opacity=".6" />
      <circle cx="16" cy="21.4" r="4.4" fill="#1d1d1d" />
      <circle cx="16" cy="20.8" r="4.4" fill="#3a3a3a" />
      <circle cx="16" cy="20.8" r="2.8" fill="none" stroke="#5a5a5a" stroke-width=".7" />
    </svg>
  </span>
</template>
