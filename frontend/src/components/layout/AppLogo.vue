<template>
  <!-- Azulejo pintado à mão com uma dama (peça com coroa) ao centro -->
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <defs>
      <filter id="logo-pincel" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency=".16" numOctaves="2" seed="4" />
        <feDisplacementMap in="SourceGraphic" scale="0.9" />
      </filter>
      <radialGradient id="logo-vidrado" cx=".3" cy=".22" r=".95">
        <stop offset="0" stop-color="#fff" stop-opacity=".55" />
        <stop offset=".45" stop-color="#fff" stop-opacity="0" />
        <stop offset="1" stop-color="#8a7a5a" stop-opacity=".1" />
      </radialGradient>
    </defs>
    <rect x="1" y="1" width="46" height="46" rx="4" fill="#f7f2e6" />
    <g filter="url(#logo-pincel)">
      <rect
        x="3.5"
        y="3.5"
        width="41"
        height="41"
        rx="2"
        fill="none"
        stroke="#1f4f8f"
        stroke-width="2.6"
      />
      <path
        d="M3.5 12A8.5 8.5 0 0 0 12 3.5H3.5ZM44.5 12A8.5 8.5 0 0 1 36 3.5H44.5ZM44.5 36A8.5 8.5 0 0 0 36 44.5H44.5ZM3.5 36A8.5 8.5 0 0 1 12 44.5H3.5Z"
        fill="#1f4f8f"
      />
      <circle cx="24" cy="24" r="13" fill="#1f4f8f" />
      <circle cx="24" cy="24" r="9.6" fill="none" stroke="#f7f2e6" stroke-width="1.3" />
      <path
        d="M18 27.4L17.2 19.6L20.8 22.4L24 17.2L27.2 22.4L30.8 19.6L30 27.4Z"
        fill="#d9a441"
        stroke="#163d72"
        stroke-width=".7"
        stroke-linejoin="round"
      />
    </g>
    <rect x="1" y="1" width="46" height="46" rx="4" fill="url(#logo-vidrado)" />
    <rect x="1.5" y="1.5" width="45" height="45" rx="3.6" fill="none" stroke="#cfc5ae" />
  </svg>
</template>
