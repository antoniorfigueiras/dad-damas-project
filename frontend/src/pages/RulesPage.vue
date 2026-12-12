<script setup>
import { ref } from 'vue'
import { BookOpenIcon, DownloadIcon, ScaleIcon, SwordsIcon, TrophyIcon } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const activeTab = ref('basicas')

const tabs = [
  { id: 'basicas', label: 'Tabuleiro & Peças', icon: BookOpenIcon },
  { id: 'capturas', label: 'Capturas & Limites', icon: SwordsIcon },
  { id: 'competicao', label: 'Competição & Ritmos', icon: TrophyIcon },
]

// Grelha 8x8 com a numeração oficial FPD (casas escuras 1 a 32, perspetiva das Brancas)
const boardCells = Array.from({ length: 64 }, (_, idx) => {
  const row = Math.floor(idx / 8)
  const col = idx % 8
  const isDark = (row + col) % 2 === 1
  if (!isDark) return { isDark: false, num: null }
  const darkIndexInRow = Math.floor(col / 2)
  const num = 32 - (row * 4 + darkIndexInRow)
  return { isDark: true, num }
})
</script>

<template>
  <div class="mb-6 flex flex-wrap items-start justify-between gap-4">
    <div>
      <div class="mb-1 flex items-center gap-2">
        <h2 class="text-2xl font-semibold">Regras Oficiais (FPD)</h2>
        <Badge variant="secondary">Em vigor desde 1 Abr 2026</Badge>
      </div>
      <p class="text-sm text-muted-foreground">
        Regulamento oficial do Jogo de Damas Portuguesas da Federação Portuguesa de Damas.
      </p>
    </div>

    <a
      href="/regras-fpd-2026.pdf"
      download="Regras_Oficiais_Damas_FPD_2026.pdf"
      class="inline-flex h-9 items-center gap-2 rounded-md border-2 border-foreground bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
    >
      <DownloadIcon class="size-4" /> Descarregar PDF oficial
    </a>
  </div>

  <!-- Separadores -->
  <div class="mb-6 flex flex-wrap gap-2">
    <Button
      v-for="tab in tabs"
      :key="tab.id"
      :variant="activeTab === tab.id ? 'default' : 'outline'"
      @click="activeTab = tab.id"
    >
      <component :is="tab.icon" class="size-4" /> {{ tab.label }}
    </Button>
  </div>

  <!-- TAB 1: TABULEIRO & PEÇAS -->
  <div
    v-if="activeTab === 'basicas'"
    class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
  >
    <div class="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Artigo 1 & 2 · Tabuleiro e Posição Inicial</CardTitle>
          <CardDescription>64 casas alternadas · 32 casas escuras jogáveis</CardDescription>
        </CardHeader>
        <CardContent class="space-y-2 text-sm">
          <p>
            • O tabuleiro orienta-se com a <strong>grande diagonal escura («Rio»)</strong> a começar
            no canto inferior direito de cada jogador.
          </p>
          <p>
            • Cada jogador começa com <strong>12 peões</strong> nas três primeiras linhas do seu
            lado (casas 1–12 para as Brancas; 21–32 para as Pretas).
          </p>
          <p>• As <strong>Brancas</strong> efetuam sempre o primeiro lance da partida.</p>
          <p>
            • <strong>Objetivo:</strong> capturar todas as peças do adversário ou deixá-las
            completamente bloqueadas sem lances legais.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Artigo 3.1 e 3.2 · Movimento e Promoção</CardTitle>
        </CardHeader>
        <CardContent class="space-y-2 text-sm">
          <p>
            • <strong>Peão:</strong> desloca-se apenas em diagonal para a frente, uma casa livre de
            cada vez (nunca recua em movimento simples nem em captura).
          </p>
          <p>
            • <strong>Coroação (Dama):</strong> ao atingir a última linha do oponente (casas 29–32
            para Brancas; 1–4 para Pretas), o peão promove a Dama e termina imediatamente a jogada.
          </p>
          <p>
            • <strong>Dama:</strong> move-se em diagonal para a frente ou para trás percorrendo
            qualquer número de casas livres («dama volante»), sem saltar peças da própria cor.
          </p>
        </CardContent>
      </Card>
    </div>

    <!-- Diagrama interativo das 32 casas -->
    <Card>
      <CardHeader>
        <CardTitle class="text-base">Numeração Oficial (1–32)</CardTitle>
        <CardDescription>Perspetiva das Brancas</CardDescription>
      </CardHeader>
      <CardContent>
        <div
          class="mx-auto grid aspect-square max-w-[16rem] grid-cols-8 border-2 border-foreground"
        >
          <div
            v-for="(cell, i) in boardCells"
            :key="i"
            class="flex items-center justify-center text-[10px] font-bold"
            :class="cell.isDark ? 'bg-amber-800/85 text-amber-50' : 'bg-amber-100'"
          >
            {{ cell.num }}
          </div>
        </div>
        <p class="mt-3 text-xs text-muted-foreground">
          As casas <strong>1</strong> (canto inferior direito) a <strong>32</strong> (canto superior
          esquerdo) servem para a notação oficial e aberturas sorteadas da FPD.
        </p>
      </CardContent>
    </Card>
  </div>

  <!-- TAB 2: CAPTURAS & LIMITES -->
  <div v-else-if="activeTab === 'capturas'" class="grid grid-cols-1 gap-6 md:grid-cols-2">
    <Card>
      <CardHeader>
        <CardTitle class="flex items-center gap-2">
          <ScaleIcon class="size-4" /> Artigo 3.3–3.8 · Regras de Captura
        </CardTitle>
        <CardDescription>A captura é sempre obrigatória</CardDescription>
      </CardHeader>
      <CardContent class="space-y-2 text-sm">
        <p>
          • <strong>Peão:</strong> salta para a frente sobre uma peça adversária adjacente para a
          casa imediatamente seguinte na mesma diagonal (pode encadear capturas múltiplas).
        </p>
        <p>
          • <strong>Dama:</strong> captura à distância na mesma diagonal desde que o caminho até à
          peça esteja livre e exista pelo menos uma casa livre após ela (pode mudar de diagonal em
          ângulos de 90° em capturas múltiplas).
        </p>
        <p>
          • <strong>Lei da Quantidade:</strong> havendo várias opções de captura, é obrigatório
          escolher a sequência que elimina o <strong>maior número de peças</strong>.
        </p>
        <p>
          • <strong>Lei da Qualidade:</strong> em caso de empate na quantidade, é obrigatório
          capturar a <strong>melhor qualidade</strong> (Dama em vez de peão).
        </p>
        <p>
          • As peças capturadas só são removidas do tabuleiro no final da sequência completa; a Dama
          não pode saltar duas vezes sobre a mesma peça.
        </p>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>Artigo 3.9 e Artigo 5 · Empates e Limites</CardTitle>
        <CardDescription>Condições oficiais de término da partida</CardDescription>
      </CardHeader>
      <CardContent class="space-y-2 text-sm">
        <p>
          • <strong>Regra dos 20 lances:</strong> quando restam no máximo 4 peças de cada lado (com
          pelo menos 1 Dama em cada lado), inicia-se uma contagem de 20 lances por jogador; se não
          houver captura nem movimento de peão, declara-se empate.
        </p>
        <p>
          • <strong>A «Forçada» (3 Damas vs 1 Dama):</strong> o lado com 3 Damas a dominar o «Rio»
          tem <strong>12 lances</strong> para capturar a Dama solitária; caso contrário, é empate.
        </p>
        <p>
          • <strong>Repetição de posição:</strong> a repetição da mesma posição 3 vezes resulta em
          empate.
        </p>
        <p>
          • <strong>Outros empates:</strong> acordo mútuo (com ≤ 8 peças totais e pelo menos 1 Dama
          de cada lado nos ritmos Rapid/Blitz) ou impossibilidade mútua de vitória.
        </p>
      </CardContent>
    </Card>
  </div>

  <!-- TAB 3: COMPETIÇÃO & RITMOS -->
  <div v-else class="grid grid-cols-1 gap-6 md:grid-cols-2">
    <Card>
      <CardHeader>
        <CardTitle>Artigo 6 & 10 · Relógio e Pontuação</CardTitle>
      </CardHeader>
      <CardContent class="space-y-2 text-sm">
        <p>
          • <strong>Pontuação oficial:</strong> Vitória = <strong>1 ponto</strong> · Empate =
          <strong>½ ponto</strong> · Derrota = <strong>0 pontos</strong>.
        </p>
        <p>
          • <strong>Queda de seta:</strong> ultrapassar o tempo limite resulta em derrota imediata.
        </p>
        <p>
          • <strong>Aberturas Sorteadas (Apêndice A):</strong> em competição oficial, os primeiros 2
          ou 3 lances podem ser sorteados da tabela da FPD (43 aberturas a 2 lances e 301 a 3
          lances) para equilibrar a partida.
        </p>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>Apêndices B, C e D · Ritmos de Jogo</CardTitle>
      </CardHeader>
      <CardContent class="space-y-2 text-sm">
        <p>
          • <strong>Blitz (Relâmpago):</strong> tempo total (base + 30× incremento) superior a 3
          minutos e inferior a 7,5 minutos por jogador (ex.: <code>3 + 2</code> ou
          <code>5 + 3</code>).
        </p>
        <p>
          • <strong>Rapid (Rápidas):</strong> tempo total superior a 7,5 minutos e inferior a 15
          minutos por jogador (ex.: <code>10 + 0</code> ou <code>10 + 5</code>).
        </p>
        <p>• <strong>Clássico:</strong> tempos iguais ou superiores a 15 minutos por jogador.</p>
        <p>
          • <strong>Matches e Torneios:</strong> disputados em número par de jogos (2 ou 4 por
          ronda) para alternar as cores Brancas e Pretas.
        </p>
      </CardContent>
    </Card>
  </div>
</template>
