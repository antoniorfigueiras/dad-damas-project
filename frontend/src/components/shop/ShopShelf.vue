<script setup>
import { nextTick, onMounted, ref } from 'vue'

defineProps({
  label: { type: String, default: '' },
  // Uma só fila que se arrasta para o lado (no separador "Tudo")
  scroll: { type: Boolean, default: false },
})

const row = ref(null)
const canLeft = ref(false)
const canRight = ref(false)

function update() {
  const el = row.value
  if (!el) return
  canLeft.value = el.scrollLeft > 4
  canRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
}

function move(direction) {
  row.value?.scrollBy({ left: direction * row.value.clientWidth * 0.8, behavior: 'smooth' })
}

onMounted(() => nextTick(update))
</script>

<template>
  <section class="relative">
    <div v-if="label" class="relative h-0">
      <span class="rotulo font-hand">{{ label }}</span>
      <span v-if="scroll && (canLeft || canRight)" class="dica font-hand">
        arrasta para ver mais →
      </span>
    </div>
    <div class="relative">
      <div
        ref="row"
        class="fila"
        :class="[scroll ? 'fila-scroll' : 'fila-grelha', { 'com-mais': scroll && canRight }]"
        @scroll.passive="update"
      >
        <slot />
      </div>
      <button
        v-if="scroll && canLeft"
        class="seta left-1"
        aria-label="Ver os anteriores"
        @click="move(-1)"
      >
        ‹
      </button>
      <button v-if="scroll && canRight" class="seta right-1" aria-label="Ver mais" @click="move(1)">
        ›
      </button>
    </div>
    <div class="tabua" />
  </section>
</template>

<style scoped>
.rotulo {
  position: absolute;
  left: 12px;
  top: 6px;
  z-index: 6;
  background: #fffdf6;
  border: 1px solid #cdbf9f;
  padding: 1px 10px;
  font-size: 14px;
  color: #3c4660;
  transform: rotate(-1.5deg);
  box-shadow: 0 2px 3px rgb(0 0 0 / 0.15);
}
.dica {
  position: absolute;
  right: 12px;
  top: 8px;
  z-index: 6;
  font-size: 15px;
  color: #6b7389;
}
/* No telemóvel não cabe ao lado da etiqueta; o botão › já mostra que há mais */
@media (max-width: 639px) {
  .dica {
    display: none;
  }
}
.fila {
  display: flex;
  align-items: flex-end;
  gap: 48px;
  padding: 48px 40px 14px;
}
/* As etiquetas dos preços descem um pouco abaixo dos artigos: mais espaço em baixo,
   por cima da tábua, para não ficarem cortadas nem a fila andar na vertical */
.fila-scroll {
  position: relative;
  z-index: 1;
  padding-bottom: 34px;
  margin-bottom: -20px;
  overflow-x: auto;
  overflow-y: hidden;
  scroll-snap-type: x mandatory;
  scroll-padding: 0 40px;
  scrollbar-width: none;
}
.fila-scroll::-webkit-scrollbar {
  display: none;
}
.fila-scroll > :deep(*) {
  flex: 0 0 auto;
  scroll-snap-align: start;
}
/* Ainda há artigos à direita: o último vai desaparecendo */
.com-mais {
  mask-image: linear-gradient(90deg, #000 calc(100% - 90px), transparent);
}
.fila-grelha {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  justify-items: center;
  gap: 40px 32px;
}
.seta {
  position: absolute;
  top: 50%;
  z-index: 7;
  width: 40px;
  height: 40px;
  margin-top: -14px;
  border-radius: 50%;
  background: #fffdf6;
  border: 1px solid #cdbf9f;
  box-shadow: 0 2px 4px rgb(0 0 0 / 0.2);
  font-size: 26px;
  line-height: 34px;
  color: var(--primary);
}
.seta:hover {
  background: #fff;
}
.tabua {
  height: 16px;
  margin: 0 -18px 26px;
  background: linear-gradient(#9a6a43, #7a4f2e);
  border-top: 2px solid #b4835a;
  box-shadow: 0 8px 10px rgb(50 30 10 / 0.35);
}
</style>
