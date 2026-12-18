<script setup>
defineProps({
  // 1 Zé Aprendiz, 2 D. Rosa, 3 Sr. Fonseca, 4 Mestre Albano
  level: { type: Number, default: 2 },
})
</script>

<template>
  <!-- Retrato de sócio: guache em cores lisas, fundo de estúdio e passe-partout oval -->
  <svg viewBox="0 0 40 40" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
    <!-- Zé Aprendiz: boné torto, orelhas de abano, sardas, camisola às riscas -->
    <template v-if="level === 1">
      <rect width="40" height="40" fill="#ecd496" />
      <path d="M0 0 H25 Q15 18 21 40 H0 Z" fill="#f2deab" />
      <path d="M3 40 C3.5 33.8 9 31.2 15.2 30.4 H24.8 C31 31.2 36.5 33.8 37 40 Z" fill="#f6ecd8" />
      <path d="M28 31.3 C33 32.6 36.6 35 37 40 H31 C31 36 30 33 28 31.3 Z" fill="#e4d6ba" />
      <g fill="#b8432f">
        <path d="M6.2 33.6 Q20 31.6 33.8 33.6 L34.9 35 Q20 33 5.1 35 Z" />
        <path d="M4.3 37 Q20 35 35.7 37 L36.3 38.5 Q20 36.5 3.7 38.5 Z" />
      </g>
      <path d="M16.8 24.5 V31 Q20 33 23.2 31 V24.5 Z" fill="#f2d3b1" />
      <path d="M16.8 26.4 Q20 29.6 23.2 26.4 V28.8 Q20 31 16.8 28.8 Z" fill="#dfae88" />
      <path d="M15.2 30.4 Q20 34 24.8 30.4" fill="none" stroke="#1f4f8f" stroke-width="1.1" />
      <ellipse cx="11.5" cy="20" rx="2.1" ry="2.7" fill="#f2d3b1" />
      <ellipse cx="28.5" cy="20" rx="2.1" ry="2.7" fill="#e6b994" />
      <path
        d="M11.2 18.6 Q10.4 20 11.6 21.6 M28.8 18.6 Q29.6 20 28.4 21.6"
        fill="none"
        stroke="#c98e68"
        stroke-width=".5"
      />
      <ellipse cx="20" cy="18.8" rx="8" ry="8.8" fill="#f2d3b1" />
      <path
        d="M26.6 13 Q28.6 19 26.4 24.4 Q24 27.4 20.2 27.6 Q24.8 25 26 20 Q26.8 16.4 26.6 13 Z"
        fill="#e6b994"
      />
      <path
        d="M12.3 14.6 Q11.4 18 12.6 20.4 L13.6 16 Z M27.7 14.6 Q28.6 18 27.4 20.4 L26.4 16 Z"
        fill="#6b4428"
      />
      <g transform="rotate(-7 20 14)">
        <path d="M11.4 15 Q11 7.2 20 6.8 Q29 7.2 28.6 15 Z" fill="#1f4f8f" />
        <path d="M24 7.4 Q28.9 8.8 28.6 15 H25.2 Q25.8 10.6 24 7.4 Z" fill="#183f73" />
        <path
          d="M20 7 V15 M15.4 8.2 Q14 11 14.2 15"
          fill="none"
          stroke="#163d72"
          stroke-width=".5"
        />
        <circle cx="20" cy="7.1" r=".9" fill="#163d72" />
        <path d="M10 14.4 Q20 12.2 30 14.4 Q31 17.4 20 17.1 Q9 17.4 10 14.4 Z" fill="#163d72" />
        <path d="M11 15.7 Q20 14.1 29.2 15.7" fill="none" stroke="#2f68ad" stroke-width=".5" />
      </g>
      <path
        d="M14.8 18.5 Q16.5 17.6 18 18.3 M22 18.3 Q23.5 17.6 25.2 18.5"
        fill="none"
        stroke="#6b4428"
        stroke-width=".85"
      />
      <ellipse cx="16.6" cy="20.4" rx=".9" ry="1.05" fill="#3b2a1c" />
      <ellipse cx="23.4" cy="20.4" rx=".9" ry="1.05" fill="#3b2a1c" />
      <circle cx="16.9" cy="20" r=".3" fill="#fff" />
      <circle cx="23.7" cy="20" r=".3" fill="#fff" />
      <ellipse cx="14.5" cy="23.1" rx="1.8" ry="1.1" fill="#ec9479" opacity=".45" />
      <ellipse cx="25.5" cy="23.1" rx="1.8" ry="1.1" fill="#ec9479" opacity=".45" />
      <g fill="#a8653e">
        <circle cx="13.8" cy="22.2" r=".35" />
        <circle cx="15.1" cy="22.8" r=".35" />
        <circle cx="14.6" cy="21.6" r=".3" />
        <circle cx="26.2" cy="22.2" r=".35" />
        <circle cx="24.9" cy="22.8" r=".35" />
        <circle cx="25.4" cy="21.6" r=".3" />
      </g>
      <path d="M20.2 20.9 Q21.5 22.6 20 23" fill="none" stroke="#c98e68" stroke-width=".7" />
      <path d="M16.8 24.3 Q20 28 23.2 24.3 Q20 25.3 16.8 24.3 Z" fill="#7c2f22" />
      <path d="M17.7 24.7 Q20 25.5 22.3 24.7 L22 25.4 Q20 26 18 25.4 Z" fill="#fff" />
    </template>

    <!-- D. Rosa: cabelo grisalho com carrapito, arrecadas de ouro, casaco de malha -->
    <template v-else-if="level === 2">
      <rect width="40" height="40" fill="#c6d4e6" />
      <path d="M0 0 H25 Q15 18 21 40 H0 Z" fill="#d3deec" />
      <path d="M4 40 C4.5 34 9.5 31.4 15.5 30.6 H24.5 C30.5 31.4 35.5 34 36 40 Z" fill="#b8432f" />
      <path
        d="M28.4 31.6 C33 33 35.6 35.6 36 40 H31.4 C31.4 36.4 30.4 33.4 28.4 31.6 Z"
        fill="#963424"
      />
      <path d="M16 30.6 L19 40 H21 L24 30.6 Z" fill="#f7f0e2" />
      <path d="M19 40 L16 30.6 M21 40 L24 30.6" stroke="#8a2e20" stroke-width=".5" />
      <circle cx="18.6" cy="35.4" r=".55" fill="#f1e3c4" />
      <circle cx="19.3" cy="38.4" r=".55" fill="#f1e3c4" />
      <path d="M17.2 25 V31 Q20 32.6 22.8 31 V25 Z" fill="#f3d4b8" />
      <path d="M17.2 26.6 Q20 29.6 22.8 26.6 V28.8 Q20 30.8 17.2 28.8 Z" fill="#ddb092" />
      <path
        d="M16 30.6 Q15.4 33.8 18.6 33 Q19.6 32.2 20 31.7 Z M24 30.6 Q24.6 33.8 21.4 33 Q20.4 32.2 20 31.7 Z"
        fill="#fffaf0"
        stroke="#d6cbb7"
        stroke-width=".3"
      />
      <ellipse cx="12.7" cy="20.6" rx="1.4" ry="2.1" fill="#f3d4b8" />
      <ellipse cx="27.3" cy="20.6" rx="1.4" ry="2.1" fill="#e5bb9c" />
      <ellipse cx="20" cy="19.2" rx="7.4" ry="8.5" fill="#f3d4b8" />
      <path
        d="M26 13.6 Q28 19.2 26 24.6 Q23.6 27.6 20.2 27.7 Q24.4 25.4 25.6 20.4 Q26.3 16.6 26 13.6 Z"
        fill="#e5bb9c"
      />
      <circle cx="20" cy="8.4" r="3.7" fill="#a49d94" />
      <path d="M22.6 5.8 Q24.6 8.4 22.4 11.2 Q23.4 8.4 22.6 5.8 Z" fill="#878077" />
      <path
        d="M17.4 7.4 Q20 5.6 22.4 7.6 M17.2 9.6 Q20 8 22.6 9.8"
        fill="none"
        stroke="#c3bdb4"
        stroke-width=".5"
      />
      <path
        d="M11.6 21.4 Q10 12.6 15 10.4 Q20 8.4 25 10.4 Q30 12.6 28.4 21.4 Q27.6 16.2 26.2 14.6 Q23 12.6 20 13.8 Q17 12.6 13.8 14.6 Q12.4 16.2 11.6 21.4 Z"
        fill="#a49d94"
      />
      <path
        d="M25.2 10.6 Q29.6 13 28.4 21.4 Q27.8 16 26.2 14.6 Q25.6 12.2 25.2 10.6 Z"
        fill="#878077"
      />
      <path
        d="M13.4 13.8 Q16.4 11.2 19.6 12.6 M20.4 12.6 Q23.6 11.2 26.4 13.6 M12.6 17 Q13.2 14.4 15.4 13.4"
        fill="none"
        stroke="#c3bdb4"
        stroke-width=".5"
      />
      <path
        d="M15.1 17.5 Q16.6 16.7 18 17.4 M22 17.4 Q23.4 16.7 24.9 17.5"
        fill="none"
        stroke="#8a8178"
        stroke-width=".6"
      />
      <ellipse cx="16.6" cy="19.6" rx=".8" ry=".95" fill="#3b2a1c" />
      <ellipse cx="23.4" cy="19.6" rx=".8" ry=".95" fill="#3b2a1c" />
      <circle cx="16.85" cy="19.25" r=".26" fill="#fff" />
      <circle cx="23.65" cy="19.25" r=".26" fill="#fff" />
      <path
        d="M14.5 19.4 L13.8 19 M14.5 20 L13.8 20.2 M25.5 19.4 L26.2 19 M25.5 20 L26.2 20.2"
        stroke="#c99a7c"
        stroke-width=".35"
      />
      <ellipse cx="15.2" cy="22.8" rx="1.7" ry="1.1" fill="#e4836f" opacity=".45" />
      <ellipse cx="24.8" cy="22.8" rx="1.7" ry="1.1" fill="#e4836f" opacity=".45" />
      <path d="M20.1 20.5 Q21.2 22.4 19.8 22.8" fill="none" stroke="#c99a7c" stroke-width=".65" />
      <path
        d="M16.9 23.4 Q16.4 24.6 17 25.5 M23.1 23.4 Q23.6 24.6 23 25.5"
        fill="none"
        stroke="#d6a98a"
        stroke-width=".45"
      />
      <path d="M17.6 24.5 Q20 26.6 22.4 24.5 Q20 25.2 17.6 24.5 Z" fill="#b4584a" />
      <g fill="#d9a441" stroke="#8f6420" stroke-width=".3">
        <circle cx="12.7" cy="22.9" r=".55" />
        <path d="M11.1 23.6 Q12.7 27.8 14.3 23.6 Q12.7 25.6 11.1 23.6 Z" />
        <circle cx="27.3" cy="22.9" r=".55" />
        <path d="M25.7 23.6 Q27.3 27.8 28.9 23.6 Q27.3 25.6 25.7 23.6 Z" />
      </g>
    </template>

    <!-- Sr. Fonseca: boina, bigode farto, casaco de bombazina, colarinho aberto -->
    <template v-else-if="level === 3">
      <rect width="40" height="40" fill="#b8c39f" />
      <path d="M0 0 H25 Q15 18 21 40 H0 Z" fill="#c4cdab" />
      <path d="M2.5 40 C3 33.5 9 30.8 15 30 H25 C31 30.8 37 33.5 37.5 40 Z" fill="#6b5440" />
      <path
        d="M28.6 31.2 C33.6 32.6 37 35.4 37.5 40 H31.6 C31.6 36 30.6 33 28.6 31.2 Z"
        fill="#53402f"
      />
      <path d="M15.4 30 L20 37.8 L24.6 30 Z" fill="#f3eee3" />
      <path
        d="M15 30.2 L13 33.4 L18.8 40 H20.4 Z M25 30.2 L27 33.4 L21.2 40 H19.6 Z"
        fill="#53402f"
      />
      <path d="M13 33.4 L18.8 40 M27 33.4 L21.2 40" stroke="#82694f" stroke-width=".45" />
      <path d="M16.4 24.8 V30.6 Q20 32.6 23.6 30.6 V24.8 Z" fill="#e8bc95" />
      <path d="M16.4 26.6 Q20 30 23.6 26.6 V29 Q20 31.2 16.4 29 Z" fill="#cf9a72" />
      <path
        d="M15.4 30 L17.2 33.8 L20 31.4 Z M24.6 30 L22.8 33.8 L20 31.4 Z"
        fill="#fbf8f1"
        stroke="#d5ccbb"
        stroke-width=".3"
      />
      <ellipse cx="12" cy="20.2" rx="1.6" ry="2.4" fill="#e8bc95" />
      <ellipse cx="28" cy="20.2" rx="1.6" ry="2.4" fill="#d6a47c" />
      <path
        d="M12.2 17 Q12.2 9.8 20 9.8 Q27.8 9.8 27.8 17 L27.6 21.5 Q27 27.4 20 28 Q13 27.4 12.4 21.5 Z"
        fill="#e8bc95"
      />
      <path
        d="M26.2 13 Q27.8 15 27.8 17 L27.6 21.5 Q27 27.4 20.2 28 Q25 25.6 25.8 21.4 Q26.6 17 26.2 13 Z"
        fill="#d6a47c"
      />
      <path
        d="M12.3 14.2 V19.8 Q13.5 18 13.9 15 Z M27.7 14.2 V19.8 Q26.5 18 26.1 15 Z"
        fill="#6d655c"
      />
      <path
        d="M9 13.6 Q8.4 8.6 17 7.4 Q27 6.4 30.8 11 Q32 13.6 28.6 14.3 Q20 15.6 9 13.6 Z"
        fill="#2b2826"
      />
      <path d="M9.4 13 Q20 15 29.8 13.4 Q30 14.6 28.6 14.8 Q20 16.2 9.4 14 Z" fill="#191715" />
      <path d="M11.6 10.4 Q15.4 8.2 21 8" fill="none" stroke="#4a4541" stroke-width=".6" />
      <path d="M18.4 7.6 L18.7 5.6" stroke="#2b2826" stroke-width="1.1" />
      <path
        d="M14.1 17.4 Q16.2 15.8 18.4 16.9 L18.3 17.8 Q16.2 16.9 14.3 18.1 Z M25.9 17.4 Q23.8 15.8 21.6 16.9 L21.7 17.8 Q23.8 16.9 25.7 18.1 Z"
        fill="#4a4038"
      />
      <ellipse cx="16.4" cy="19.5" rx=".8" ry=".85" fill="#3b2a1c" />
      <ellipse cx="23.6" cy="19.5" rx=".8" ry=".85" fill="#3b2a1c" />
      <path
        d="M15.1 19 Q16.4 18.3 17.7 19 M22.3 19 Q23.6 18.3 24.9 19"
        fill="none"
        stroke="#3b2a1c"
        stroke-width=".45"
      />
      <path
        d="M15.4 20.8 Q16.4 21.3 17.4 20.8 M22.6 20.8 Q23.6 21.3 24.6 20.8"
        fill="none"
        stroke="#c98d66"
        stroke-width=".4"
      />
      <path
        d="M20 18.8 L21 22.4 Q21.8 23.6 20.2 23.7 Q18.8 23.7 19.2 22.9"
        fill="none"
        stroke="#b9825c"
        stroke-width=".7"
      />
      <path
        d="M16.6 22.6 Q15.6 24 15.9 25.2 M23.4 22.6 Q24.4 24 24.1 25.2"
        fill="none"
        stroke="#c98d66"
        stroke-width=".45"
      />
      <path
        d="M14.9 24.8 Q16 22.4 20 23.4 Q24 22.4 25.1 24.8 Q25.7 26 24.6 26.2 Q22.4 25 20 25.3 Q17.6 25 15.4 26.2 Q14.3 26 14.9 24.8 Z"
        fill="#4b3a2c"
      />
      <path
        d="M16.4 24.2 Q18 23.6 19.4 24.2 M20.6 24.2 Q22 23.6 23.6 24.2"
        fill="none"
        stroke="#715a45"
        stroke-width=".4"
      />
      <path d="M18.4 26.5 Q20 27.4 21.6 26.5" fill="none" stroke="#3b2a1c" stroke-width=".55" />
    </template>

    <!-- Mestre Albano: careca, barba branca, óculos redondos, laço, casaco de bombazina -->
    <template v-else>
      <rect width="40" height="40" fill="#35568a" />
      <path d="M0 0 H25 Q15 18 21 40 H0 Z" fill="#3f6298" />
      <path d="M3 40 C3.5 33.6 9 31 15 30.2 H25 C31 31 36.5 33.6 37 40 Z" fill="#8a6238" />
      <path
        d="M28.4 31.2 C33.4 32.6 36.6 35.4 37 40 H31.2 C31.2 36 30.4 33 28.4 31.2 Z"
        fill="#6b4a29"
      />
      <path d="M15.2 30.2 L20 39 L24.8 30.2 Z" fill="#f6f1e6" />
      <path
        d="M15 30.4 L13.2 33.4 L18.8 40 H20 Z M25 30.4 L26.8 33.4 L21.2 40 H20 Z"
        fill="#6b4a29"
      />
      <path d="M17.4 32.6 L20 33.7 L22.6 32.6 V35.2 L20 34.1 L17.4 35.2 Z" fill="#b8432f" />
      <rect x="19.3" y="33.1" width="1.4" height="1.6" rx=".3" fill="#8f2f20" />
      <path
        d="M14 11.8 Q11.6 12.2 11.2 14.4 L10.4 15 L11 15.8 L10.3 16.8 L11.2 17.4 L10.9 18.4 L12.8 18.6 Z M26 11.8 Q28.4 12.2 28.8 14.4 L29.6 15 L29 15.8 L29.7 16.8 L28.8 17.4 L29.1 18.4 L27.2 18.6 Z"
        fill="#f1eee8"
      />
      <path
        d="M28.8 14.4 L29.6 15 L29 15.8 L29.7 16.8 L28.8 17.4 L29.1 18.4 L28 18.5 Q28.6 16.4 28.8 14.4 Z"
        fill="#d4cfc6"
      />
      <ellipse cx="12.4" cy="19.4" rx="1.5" ry="2.3" fill="#f2d6bd" />
      <ellipse cx="27.6" cy="19.4" rx="1.5" ry="2.3" fill="#ddb397" />
      <ellipse cx="20" cy="18.2" rx="7.4" ry="8.9" fill="#f2d6bd" />
      <path d="M26 12.4 Q28 18 26.4 23 L23 26 Q25.6 20 26 12.4 Z" fill="#ddb397" />
      <ellipse cx="17.4" cy="11.8" rx="2.4" ry="1.1" fill="#fff" opacity=".4" />
      <path
        d="M17 13.1 Q20 12.5 23 13.1 M17.6 14.3 Q20 13.8 22.4 14.3"
        fill="none"
        stroke="#d9ab8c"
        stroke-width=".4"
      />
      <path
        d="M12.6 19.4 Q12 27.4 15.5 30.8 Q18 33.2 20 33.2 Q22 33.2 24.5 30.8 Q28 27.4 27.4 19.4 Q26.8 23 25 24 Q22.4 23 20 23.6 Q17.6 23 15 24 Q13.2 23 12.6 19.4 Z"
        fill="#f3f0ea"
      />
      <path
        d="M27.4 19.4 Q28 27.4 24.5 30.8 Q22 33.2 20 33.2 Q23.4 31 25 27.6 Q26.4 24.6 27.4 19.4 Z"
        fill="#d6d0c5"
      />
      <path
        d="M16.6 27.6 Q17.4 29.8 18.8 31 M20 27.6 V31.6 M23.4 27.6 Q22.6 29.8 21.2 31 M14.6 25.6 Q15 27.8 16 29"
        fill="none"
        stroke="#d2cbbf"
        stroke-width=".4"
      />
      <path d="M14.3 16.6 Q16.4 15.1 18.5 16.4" fill="none" stroke="#cfc8bc" stroke-width="1.5" />
      <path d="M25.7 16.6 Q23.6 15.1 21.5 16.4" fill="none" stroke="#cfc8bc" stroke-width="1.5" />
      <path
        d="M14.3 16.3 Q16.4 14.8 18.5 16.1 M25.7 16.3 Q23.6 14.8 21.5 16.1"
        fill="none"
        stroke="#fbf9f4"
        stroke-width="1.1"
      />
      <ellipse cx="16.4" cy="19" rx=".75" ry=".85" fill="#3b2a1c" />
      <ellipse cx="23.6" cy="19" rx=".75" ry=".85" fill="#3b2a1c" />
      <path d="M20 18.8 Q21.4 21.8 20 22.4" fill="none" stroke="#c99a7c" stroke-width=".65" />
      <g fill="#fff" fill-opacity=".18" stroke="#7a5420" stroke-width=".7">
        <circle cx="16.4" cy="18.9" r="2.5" />
        <circle cx="23.6" cy="18.9" r="2.5" />
      </g>
      <path
        d="M18.9 18.7 Q20 18 21.1 18.7 M13.9 18.4 L12.6 17.8 M26.1 18.4 L27.4 17.8"
        fill="none"
        stroke="#7a5420"
        stroke-width=".6"
      />
      <path
        d="M15 17.6 L16.2 16.8 M22.2 17.6 L23.4 16.8"
        stroke="#fff"
        stroke-width=".4"
        opacity=".8"
      />
      <path
        d="M15.8 24.3 Q17.8 22.6 20 23.6 Q22.2 22.6 24.2 24.3 Q22 25.4 20 24.7 Q18 25.4 15.8 24.3 Z"
        fill="#fff"
        stroke="#cfc8bc"
        stroke-width=".3"
      />
      <path d="M18.9 25.8 Q20 26.2 21.1 25.8" fill="none" stroke="#9a6a58" stroke-width=".5" />
    </template>

    <!-- Passe-partout oval com filete dourado -->
    <ellipse
      cx="20"
      cy="20"
      rx="17.6"
      ry="19.4"
      fill="none"
      stroke="#000"
      stroke-opacity=".13"
      stroke-width="3"
    />
    <path
      d="M0 0 H40 V40 H0 Z M20 .8 A17.4 19.2 0 1 0 20 39.2 A17.4 19.2 0 1 0 20 .8 Z"
      fill="#f6ecd5"
      fill-rule="evenodd"
    />
    <ellipse cx="20" cy="20" rx="17.4" ry="19.2" fill="none" stroke="#b98b3a" stroke-width=".7" />
  </svg>
</template>
