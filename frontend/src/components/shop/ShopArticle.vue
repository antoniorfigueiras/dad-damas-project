<script setup>
import { computed } from 'vue'
import { TIERS, boardById, boardSvg, pieceSvg, piecesById } from '@/lib/shop'

// Um artigo na montra: caixa (tabuleiro), saco (peças), cassete (música) ou embrulho (pacote)
const props = defineProps({
  article: { type: Object, required: true },
  selected: { type: Boolean, default: false },
})
defineEmits(['choose'])

const a = computed(() => props.article)
const board = computed(() => (a.value.kind === 'board' ? boardById(a.value.key) : null))
const pieces = computed(() => (a.value.kind === 'pieces' ? piecesById(a.value.key) : null))
const art = computed(() => (board.value ? boardSvg(board.value.id, { pieces: 'classicas' }) : ''))
const bundleArt = computed(() => {
  const b = a.value.look?.board
  return b ? boardSvg(b, { pieces: a.value.look.pieces }) : ''
})
</script>

<template>
  <button
    type="button"
    class="artigo"
    :class="{ escolhido: selected }"
    :aria-label="`${a.name}, ${a.price} Coroas`"
    :aria-pressed="selected"
    @click="$emit('choose', a)"
  >
    <span v-if="a.kind === 'bundle'" class="autocolante a4">−{{ a.discount }}%</span>
    <span v-else-if="a.tier" class="autocolante" :class="`a${a.tier}`">{{ TIERS[a.tier] }}</span>

    <span class="etiqueta font-hand" :class="a.kind">
      <span v-if="a.fullPrice > a.price" class="antes">{{ a.fullPrice }}</span>
      {{ a.price }} Coroas
    </span>

    <!-- Tabuleiro: caixa do jogo -->
    <span v-if="board" class="caixa">
      <span class="tampa" :style="{ background: board.cover }">{{ board.name }}</span>
      <span class="arte"><span class="block size-[132px]" v-html="art" /></span>
      <span class="pe"><span>Damas · 8×8</span><span>2 jog.</span></span>
    </span>

    <!-- Peças: saco agrafado com as 4 peças -->
    <span v-else-if="pieces" class="saco">
      <span class="agrafo">{{ pieces.name }}</span>
      <span class="dentro">
        <span
          v-for="p in ['w', 'W', 'b', 'B']"
          :key="p"
          class="block size-11"
          v-html="pieceSvg(pieces.id, p)"
        />
      </span>
    </span>

    <!-- Música: cassete -->
    <span v-else-if="a.kind === 'song'" class="cassete" :style="{ '--cor': a.color }">
      <span class="etiq font-hand">
        {{ a.name }}<br />
        <small>Guitarra portuguesa</small>
      </span>
      <span class="janela"><i /><i /></span>
    </span>

    <!-- Pacote: embrulho em papel pardo com fio vermelho -->
    <span v-else class="embrulho">
      <span class="cartao">
        <b>{{ a.name }}</b>
        <span class="block">{{ a.description }}</span>
      </span>
      <span class="mostra">
        <template v-if="a.look?.board">
          <span class="block size-[78px]" v-html="bundleArt" />
          <span class="block size-7" v-html="pieceSvg(a.look.pieces, 'w')" />
          <span class="block size-7" v-html="pieceSvg(a.look.pieces, 'b')" />
        </template>
        <span v-else-if="a.look?.songs" class="mini-cassete" />
        <span v-else class="tudo font-hand">tudo!</span>
      </span>
    </span>
  </button>
</template>

<style scoped>
.artigo {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: left;
  cursor: pointer;
  transition: transform 0.15s;
}
.artigo:hover,
.artigo:focus-visible {
  transform: translateY(-4px);
  outline: none;
}
.escolhido {
  transform: translateY(-8px);
}
.escolhido::after {
  content: '';
  position: absolute;
  inset: -8px;
  border: 2px dashed var(--primary);
  border-radius: 8px;
  pointer-events: none;
}

/* Etiqueta do preço, presa com um fio */
.etiqueta {
  position: absolute;
  bottom: 40px;
  right: -22px;
  z-index: 4;
  background: #fffdf6;
  border: 1px solid #cdbf9f;
  border-radius: 3px 10px 10px 3px;
  padding: 3px 12px 3px 16px;
  font-size: 17px;
  color: #1d2433;
  white-space: nowrap;
  transform: rotate(8deg);
  box-shadow: 1px 2px 3px rgb(0 0 0 / 0.2);
}
.etiqueta::before {
  content: '';
  position: absolute;
  left: 5px;
  top: 50%;
  width: 6px;
  height: 6px;
  margin-top: -3px;
  border-radius: 50%;
  background: #efe7d6;
  box-shadow: inset 0 0 0 1px #b9a882;
}
.etiqueta::after {
  content: '';
  position: absolute;
  left: -24px;
  top: 50%;
  width: 26px;
  border-top: 1px solid #8a7a5a;
  transform: rotate(-30deg);
  transform-origin: right;
}
.etiqueta.bundle {
  bottom: -16px;
  right: -6px;
}
.etiqueta.song {
  bottom: -12px;
  right: -18px;
}
.antes {
  text-decoration: line-through;
  color: #8a7a5a;
  font-size: 14px;
  margin-right: 2px;
}

/* Autocolante redondo com o escalão */
.autocolante {
  position: absolute;
  left: -14px;
  bottom: 24px;
  z-index: 4;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  font-size: 8px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  transform: rotate(-12deg);
  box-shadow: 1px 2px 3px rgb(0 0 0 / 0.25);
}
.a1 {
  background: #f0e2c4;
  color: #7b4a28;
}
.a2 {
  background: #cfe0f4;
  color: #1f4f8f;
}
.a3 {
  background: radial-gradient(circle at 35% 30%, #f8dc8c, #d39f2d);
  color: #5d3d06;
}
.a4 {
  background: #b0302a;
  color: #fff;
  font-size: 11px;
}

/* Caixa do tabuleiro */
.caixa {
  width: 170px;
  background: #fbf8f1;
  border-radius: 3px;
  box-shadow:
    4px 6px 0 rgb(60 40 20 / 0.25),
    inset 0 0 0 1px rgb(0 0 0 / 0.08);
  overflow: hidden;
}
.tampa {
  display: block;
  padding: 6px 10px 5px;
  color: #fff;
  font-family: var(--font-heading);
  font-size: 16px;
  font-weight: 700;
  line-height: 1.15;
  text-align: center;
}
.arte {
  display: flex;
  justify-content: center;
  padding: 8px 0 6px;
}
.pe {
  display: flex;
  justify-content: space-between;
  padding: 0 10px 6px;
  font-size: 10.5px;
  color: #6b7389;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

/* Saco das peças */
.saco {
  position: relative;
  display: block;
  width: 170px;
  height: 178px;
  background: linear-gradient(180deg, rgb(255 255 255 / 0.75), rgb(255 255 255 / 0.45));
  border: 1px solid rgb(0 0 0 / 0.12);
  border-radius: 4px 4px 14px 14px;
  box-shadow: 3px 5px 0 rgb(60 40 20 / 0.18);
}
.agrafo {
  position: absolute;
  inset: 0 0 auto;
  height: 26px;
  background: #e9dfc6;
  border-bottom: 1px dashed #b9a882;
  border-radius: 4px 4px 0 0;
  text-align: center;
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: 15px;
  color: #1d2433;
  line-height: 26px;
}
.dentro {
  position: absolute;
  top: 46px;
  inset-inline: 0;
  display: grid;
  grid-template-columns: repeat(2, 44px);
  gap: 18px 26px;
  justify-content: center;
}

/* Cassete */
.cassete {
  position: relative;
  display: block;
  width: 196px;
  height: 124px;
  background: #2b2b2e;
  border-radius: 6px;
  box-shadow: 3px 5px 0 rgb(30 20 10 / 0.25);
}
.etiq {
  position: absolute;
  inset: 10px 12px auto;
  height: 64px;
  background: #f8f2e2;
  border-radius: 3px;
  border-top: 8px solid var(--cor);
  padding: 4px 8px;
  font-size: 14px;
  color: #1d2433;
  line-height: 1.15;
}
.etiq small {
  color: #6b7389;
}
.janela {
  position: absolute;
  left: 50px;
  right: 50px;
  bottom: 16px;
  height: 26px;
  background: #6e5a45;
  border-radius: 13px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 6px;
}
.janela i {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #f1ece2;
  box-shadow: inset 0 0 0 5px #2b2b2e;
}

/* Embrulho do pacote */
.embrulho {
  position: relative;
  display: block;
  width: 200px;
  height: 190px;
  background: #c9a26a
    repeating-linear-gradient(45deg, rgb(255 255 255 / 0.05) 0 3px, transparent 3px 7px);
  border-radius: 3px;
  box-shadow: 4px 6px 0 rgb(60 40 20 / 0.25);
}
.embrulho::before,
.embrulho::after {
  content: '';
  position: absolute;
  background: #b0302a;
}
.embrulho::before {
  inset: 48% 0 auto;
  height: 5px;
}
.embrulho::after {
  inset: 0 auto 0 50%;
  width: 5px;
}
.cartao {
  position: absolute;
  inset: 12px 12px auto;
  z-index: 2;
  background: #fffdf6;
  border: 1px solid #cdbf9f;
  padding: 5px 8px 6px;
  font-size: 12.5px;
  color: #3c4660;
  transform: rotate(-2deg);
  box-shadow: 0 2px 3px rgb(0 0 0 / 0.15);
}
.cartao b {
  font-family: var(--font-heading);
  font-size: 16px;
  color: #1f4f8f;
}
.mostra {
  position: absolute;
  inset: auto 0 10px;
  z-index: 2;
  display: flex;
  justify-content: center;
  align-items: end;
  gap: 6px;
}
.mini-cassete {
  width: 108px;
  height: 68px;
  background: #2b2b2e;
  border-radius: 4px;
  border-top: 10px solid #c23b30;
}
.tudo {
  position: relative;
  z-index: 3;
  font-size: 30px;
  color: #fffdf6;
  text-shadow: 0 1px 2px rgb(0 0 0 / 0.4);
}

@media (prefers-reduced-motion: reduce) {
  .artigo {
    transition: none;
  }
}
</style>
