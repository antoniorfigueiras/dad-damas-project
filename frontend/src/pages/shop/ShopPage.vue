<script setup>
import { computed, onMounted, ref } from 'vue'
import { toast } from 'vue-sonner'
import ChoiceGroup from '@/components/layout/ChoiceGroup.vue'
import CoinIcon from '@/components/layout/CoinIcon.vue'
import ShopArticle from '@/components/shop/ShopArticle.vue'
import ShopShelf from '@/components/shop/ShopShelf.vue'
import { Button } from '@/components/ui/button'
import { BOARDS, PIECES, SONGS } from '@/lib/shop'
import { useAuthStore } from '@/stores/auth'
import { playSound } from '@/lib/sounds'
import { useShopStore } from '@/stores/shop'

const authStore = useAuthStore()
const shop = useShopStore()

const TABS = [
  { value: 'tudo', label: 'Tudo' },
  { value: 'pacotes', label: 'Pacotes' },
  { value: 'tabuleiros', label: 'Tabuleiros' },
  { value: 'pecas', label: 'Peças' },
  { value: 'musicas', label: 'Músicas' },
]
const tab = ref('tudo')
const chosen = ref(null)
const buying = ref(false)
const error = ref('')
const bagged = ref(null) // artigo comprado, no saco de papel
let bagTimer = null
const loadError = ref('')

const isAdmin = computed(() => authStore.user?.type === 'A')
const balance = computed(() => authStore.user?.coins_balance ?? 0)
const priceOf = (id) => shop.items.find((item) => item.id === id)?.price ?? 0
const byPrice = (list) => [...list].sort((x, y) => x.price - y.price)

// O que ainda não se tem: o que já se comprou fica no Perfil
const boards = computed(() =>
  byPrice(
    BOARDS.filter((b) => b.tier && !shop.has(`board:${b.id}`)).map((b) => ({
      kind: 'board',
      id: `board:${b.id}`,
      key: b.id,
      name: `Tabuleiro ${b.name}`,
      tier: b.tier,
      price: priceOf(`board:${b.id}`),
    })),
  ),
)
const pieces = computed(() =>
  byPrice(
    PIECES.filter((p) => p.tier && !shop.has(`pieces:${p.id}`)).map((p) => ({
      kind: 'pieces',
      id: `pieces:${p.id}`,
      key: p.id,
      name: `Peças ${p.name}`,
      tier: p.tier,
      price: priceOf(`pieces:${p.id}`),
    })),
  ),
)
const songs = computed(() =>
  SONGS.filter((s) => !shop.has(`song:${s.id}`)).map((s) => ({
    kind: 'song',
    id: `song:${s.id}`,
    name: s.name,
    color: s.color,
    price: priceOf(`song:${s.id}`),
  })),
)

const nameOf = (list, id) => list.find((x) => x.id === id)?.name

// Pacotes: só aparecem se faltarem pelo menos 2 artigos; o preço já é só do que falta
const bundles = computed(() =>
  byPrice(
    shop.bundles
      .filter((b) => b.missing.length >= 2)
      .map((b) => {
        // Pacote de um tabuleiro com as peças a condizer (os outros são o Fado e a Coleção completa)
        const pair = b.items.length === 2
        const board = pair ? b.items.find((i) => i.startsWith('board:'))?.slice(6) : null
        const set = pair ? b.items.find((i) => i.startsWith('pieces:'))?.slice(7) : null
        let description = 'Tudo o que te falta'
        if (board) description = `Tabuleiro ${nameOf(BOARDS, board)} + peças ${nameOf(PIECES, set)}`
        else if (b.id === 'fado') {
          const have = b.items.length - b.missing.length
          description = `${b.missing.length} músicas${have ? ` (já tens ${have})` : ''}`
        } else description += ` (${b.missing.length} artigos)`
        return {
          kind: 'bundle',
          id: b.id,
          name: b.name,
          price: b.price,
          fullPrice: b.full_price,
          discount: b.discount,
          description,
          look: board ? { board, pieces: set } : { songs: b.id === 'fado' },
          use: board ? { board, pieces: set } : null,
        }
      }),
  ),
)

const shelves = computed(() =>
  [
    { id: 'pacotes', label: 'Pacotes', items: bundles.value },
    { id: 'tabuleiros', label: 'Tabuleiros', items: boards.value },
    { id: 'pecas', label: 'Peças', items: pieces.value },
    { id: 'musicas', label: 'Músicas', items: songs.value },
  ].filter((s) => s.items.length && (tab.value === 'tudo' || tab.value === s.id)),
)

// Num separador só de uma categoria, os artigos ficam em prateleiras de 4
function rowsOf(items) {
  const rows = []
  for (let i = 0; i < items.length; i += 4) rows.push(items.slice(i, i + 4))
  return rows
}

// Escolher um artigo põe o talão no balcão, que fica preso ao fundo do ecrã
function choose(article) {
  chosen.value = chosen.value?.id === article.id ? null : article
  error.value = ''
  bagged.value = null
}

async function buy() {
  const article = chosen.value
  buying.value = true
  error.value = ''
  try {
    await shop.buy(article.kind === 'bundle' ? { bundle: article.id } : { item: article.id })
    chosen.value = null
    playSound('till')
    bagged.value = article.name
    clearTimeout(bagTimer)
    bagTimer = setTimeout(() => (bagged.value = null), 3000)
    // Tabuleiro e peças: pode-se passar logo a usar
    const use =
      article.kind === 'board'
        ? { board: article.key }
        : article.kind === 'pieces'
          ? { pieces: article.key }
          : article.use
    toast.success(`Compraste: ${article.name}.`, {
      description:
        article.kind === 'song' || article.id === 'fado'
          ? 'Já toca na Telefonia.'
          : 'Fica no teu Perfil, em A minha coleção.',
      action: use ? { label: 'Usar já', onClick: () => shop.use(use) } : undefined,
    })
  } catch (e) {
    error.value = e.response?.data?.message ?? 'Não foi possível comprar. Tenta outra vez.'
  } finally {
    buying.value = false
  }
}

onMounted(async () => {
  if (isAdmin.value) return
  try {
    await shop.load()
  } catch {
    loadError.value = 'A papelaria não abriu. Tenta outra vez daqui a pouco.'
  }
})
</script>

<template>
  <div class="loja">
    <!-- Fachada: toldo, tabuleta e separadores -->
    <div class="fachada">
      <div class="toldo" />
      <div class="tabuleta">
        <h1>PAPELARIA DO CLUBE</h1>
        <p>Tabuleiros · Peças · Músicas</p>
      </div>
      <ChoiceGroup
        v-if="shop.loaded && !shop.soldOut"
        v-model="tab"
        :options="TABS"
        label="Secções da papelaria"
        class="separadores"
      />
    </div>

    <div class="montra">
      <div class="vidro" :class="{ fechada: isAdmin || shop.soldOut }">
        <p v-if="isAdmin" class="aviso">Os administradores não compram na loja.</p>
        <p v-else-if="loadError" class="aviso">{{ loadError }}</p>
        <p v-else-if="!shop.loaded" class="aviso font-hand">a abrir a papelaria…</p>

        <!-- Já se comprou tudo: estore em baixo -->
        <template v-else-if="shop.soldOut">
          <div class="estore" />
          <div class="placa">
            <h2>FECHADO</h2>
            <p class="font-hand">Já levaste tudo da papelaria!</p>
          </div>
          <div class="bilhete font-hand">
            Obrigado pela preferência.<br />
            Voltamos a abrir quando houver novidades.<br />
            <span class="float-right">— O dono</span>
          </div>
        </template>

        <template v-else>
          <template v-for="shelf in shelves" :key="shelf.id">
            <ShopShelf
              v-if="tab === 'tudo'"
              :label="`${shelf.label} · ${shelf.items.length}`"
              scroll
            >
              <ShopArticle
                v-for="item in shelf.items"
                :key="item.id"
                :article="item"
                :selected="chosen?.id === item.id"
                @choose="choose"
              />
            </ShopShelf>
            <template v-else>
              <ShopShelf
                v-for="(row, i) in rowsOf(shelf.items)"
                :key="i"
                :label="i === 0 ? `${shelf.label} · ${shelf.items.length}` : ''"
              >
                <ShopArticle
                  v-for="item in row"
                  :key="item.id"
                  :article="item"
                  :selected="chosen?.id === item.id"
                  @choose="choose"
                />
              </ShopShelf>
            </template>
          </template>
          <p v-if="!shelves.length" class="aviso font-hand">Já tens tudo desta prateleira.</p>
        </template>
      </div>
    </div>

    <!-- Balcão: saldo e o talão do artigo escolhido -->
    <div
      v-if="!isAdmin"
      class="balcao"
      :class="{ 'a-pagar': chosen || bagged, 'com-saco': bagged }"
    >
      <div v-if="!chosen" class="flex items-center gap-2 text-lg">
        <CoinIcon class="size-5" />
        No teu porta-moedas: <b class="tabular-nums">{{ balance }} Coroas</b>
      </div>

      <div v-if="chosen" class="flex items-start gap-3 sm:items-center sm:gap-4">
        <div class="talao">
          PAPELARIA DO CLUBE<br />
          {{ chosen.name }}<br />
          NO PORTA-MOEDAS {{ balance }}<br />
          <b>A PAGAR {{ chosen.price }} COROAS</b>
          <template v-if="balance >= chosen.price"
            ><br />FICAM {{ balance - chosen.price }}</template
          >
        </div>
        <div class="flex flex-col items-start gap-1">
          <Button v-if="balance >= chosen.price" :disabled="buying" @click="buy">
            <template v-if="buying">A comprar…</template>
            <span v-else
              >Comprar<span class="hidden sm:inline"> por {{ chosen.price }} Coroas</span></span
            >
          </Button>
          <template v-else>
            <span class="font-hand">Faltam {{ chosen.price - balance }} Coroas.</span>
            <Button as-child size="sm" variant="secondary">
              <RouterLink to="/wallet">Carregar a carteira</RouterLink>
            </Button>
          </template>
          <span v-if="error" class="text-sm text-[#ffd9d4]">{{ error }}</span>
        </div>
      </div>
      <!-- Compra feita: vai no saco de papel -->
      <div v-else-if="bagged" class="flex items-center gap-3">
        <svg class="saco h-14 w-12" viewBox="0 0 48 56" aria-hidden="true">
          <path d="M6 10 L42 10 L44 54 L4 54 Z" fill="#c9a26b" />
          <path
            d="M6 10 L6 6 L10 10 L14 6 L18 10 L22 6 L26 10 L30 6 L34 10 L38 6 L42 10 Z"
            fill="#b38b55"
          />
          <path d="M5 50 L43 50 L44 54 L4 54 Z" fill="#a87f4b" />
          <rect x="15" y="24" width="18" height="11" fill="#fffdf6" transform="rotate(-6 24 29)" />
        </svg>
        <span class="font-hand text-[17px]">Embrulhado: {{ bagged }}</span>
      </div>
      <div v-else class="font-hand text-[17px]">
        {{
          shop.soldOut
            ? 'A tua coleção está toda no Perfil.'
            : 'Escolhe um artigo da montra. O que já compraste está no teu Perfil.'
        }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.loja {
  max-width: 1180px;
  margin: 0 auto;
}
.fachada {
  position: relative;
  background: #f3ede0;
  border: 1px solid #d9cdb4;
  border-bottom: 0;
  border-radius: 8px 8px 0 0;
  padding-bottom: 18px;
}
/* Toldo às riscas verdes e brancas, com a franja recortada */
.toldo {
  position: relative;
  height: 54px;
  border-radius: 8px 8px 0 0;
  background: repeating-linear-gradient(90deg, #2f6b4f 0 46px, #f6f1e4 46px 92px);
  box-shadow: inset 0 -8px 10px rgb(0 0 0 / 0.12);
}
.toldo::after {
  content: '';
  position: absolute;
  inset: auto 0 -14px;
  height: 14px;
  background:
    radial-gradient(circle at 23px 0, #2f6b4f 22px, transparent 23px) 0 0 / 92px 14px repeat-x,
    radial-gradient(circle at 69px 0, #f6f1e4 22px, transparent 23px) 0 0 / 92px 14px repeat-x;
  filter: drop-shadow(0 3px 2px rgb(0 0 0 / 0.15));
}
.tabuleta {
  margin: 30px auto 0;
  width: max-content;
  max-width: calc(100% - 24px);
  padding: 10px 40px 12px;
  background: #1e3b2d;
  border: 4px solid #b8913f;
  border-radius: 4px;
  box-shadow:
    0 6px 12px rgb(0 0 0 / 0.25),
    inset 0 0 0 2px #1e3b2d,
    inset 0 0 0 3px #b8913f;
  text-align: center;
}
.tabuleta h1 {
  margin: 0;
  font-family: var(--font-heading);
  font-size: clamp(20px, 4vw, 34px);
  font-weight: 700;
  letter-spacing: 0.06em;
  color: #e9c874;
}
.tabuleta p {
  margin: 2px 0 0;
  font-size: 13px;
  letter-spacing: 0.25em;
  text-transform: uppercase;
  color: #e9dfc6;
}
/* Separadores como os impressos do site: o escolhido fica circulado */
.separadores {
  max-width: 36rem;
  margin: 18px auto 0;
}
.montra {
  background: #6b4428;
  padding: 16px;
  box-shadow: 0 14px 28px rgb(60 35 15 / 0.3);
}
/* Vidro da montra, com reflexos */
.vidro {
  position: relative;
  min-height: 300px;
  padding: 10px 18px 0;
  background: linear-gradient(180deg, #e6ece9, #dfe6e2);
  overflow: hidden;
}
.vidro::before {
  content: '';
  position: absolute;
  inset: -40% -10%;
  z-index: 5;
  background: linear-gradient(
    115deg,
    transparent 38%,
    rgb(255 255 255 / 0.55) 40%,
    transparent 46%,
    transparent 60%,
    rgb(255 255 255 / 0.35) 61%,
    transparent 64%
  );
  opacity: 0.4;
  pointer-events: none;
}
.vidro.fechada {
  min-height: 520px;
}
.aviso {
  padding: 80px 0;
  text-align: center;
  font-size: 18px;
  color: #3c4660;
}

/* Fechada: estore de metal, placa pendurada e bilhete colado */
.estore {
  position: absolute;
  inset: 0;
  z-index: 7;
  background: repeating-linear-gradient(
    180deg,
    #a9adb0 0 22px,
    #8f9396 22px 24px,
    #c3c6c8 24px 26px
  );
  box-shadow: inset 0 -10px 16px rgb(0 0 0 / 0.25);
}
.estore::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  height: 18px;
  background: #6f7376;
}
.placa {
  position: absolute;
  left: 50%;
  top: 120px;
  z-index: 8;
  transform: translateX(-50%) rotate(-3deg);
  padding: 18px 44px 20px;
  background: #fffdf6;
  border: 2px solid #1d2433;
  text-align: center;
  white-space: nowrap;
  box-shadow: 0 8px 16px rgb(0 0 0 / 0.3);
}
.placa::before {
  content: '';
  position: absolute;
  left: 50%;
  top: -62px;
  width: 140px;
  height: 62px;
  transform: translateX(-50%);
  background:
    linear-gradient(
        to top left,
        transparent calc(50% - 1.5px),
        #4a4a4a calc(50% - 1px),
        #4a4a4a calc(50% + 1px),
        transparent calc(50% + 1.5px)
      )
      left / 50% 100% no-repeat,
    linear-gradient(
        to top right,
        transparent calc(50% - 1.5px),
        #4a4a4a calc(50% - 1px),
        #4a4a4a calc(50% + 1px),
        transparent calc(50% + 1.5px)
      )
      right / 50% 100% no-repeat;
}
.placa::after {
  content: '';
  position: absolute;
  left: 50%;
  top: -68px;
  width: 10px;
  height: 10px;
  margin-left: -5px;
  border-radius: 50%;
  background: #5a5a5a;
}
.placa h2 {
  margin: 0;
  font-family: var(--font-heading);
  font-size: 44px;
  letter-spacing: 0.12em;
  color: #b0302a;
}
.placa p {
  margin: 6px 0 0;
  font-size: 20px;
}
.bilhete {
  position: absolute;
  right: 6%;
  bottom: 60px;
  z-index: 8;
  width: 230px;
  padding: 14px 16px;
  background: #fbf3c8;
  font-size: 17px;
  line-height: 1.3;
  transform: rotate(4deg);
  box-shadow: 0 4px 8px rgb(0 0 0 / 0.25);
}
.bilhete::before {
  content: '';
  position: absolute;
  top: -10px;
  left: 80px;
  width: 70px;
  height: 22px;
  background: rgb(255 255 255 / 0.6);
  transform: rotate(-4deg);
}

/* Balcão de madeira com o talão */
.balcao {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 26px;
  background: linear-gradient(#8a5a36, #6f4527);
  color: #f6ecd8;
  border-radius: 0 0 8px 8px;
  box-shadow: 0 10px 18px rgb(60 35 15 / 0.3);
}
/* Com um artigo escolhido fica preso ao fundo do ecrã; as Conversas ficam por cima */
.balcao.a-pagar {
  position: sticky;
  bottom: 0;
  z-index: 30;
  justify-content: flex-start;
  box-shadow: 0 -10px 18px -6px rgb(60 35 15 / 0.45);
}
/* Saco de papel: sobe para o balcão e abana */
.saco {
  animation: saco 600ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
  transform-origin: bottom center;
}
@keyframes saco {
  from {
    opacity: 0;
    transform: translateY(14px) scale(0.8);
  }
  60% {
    transform: rotate(-5deg);
  }
}
.talao {
  padding: 8px 14px 14px;
  background: #fffdf6;
  color: #1d2433;
  font-family: var(--font-mono);
  font-size: 12.5px;
  line-height: 1.5;
  transform: rotate(1.5deg);
  box-shadow: 0 3px 6px rgb(0 0 0 / 0.25);
  clip-path: polygon(
    0 0,
    100% 0,
    100% 88%,
    95% 100%,
    90% 88%,
    85% 100%,
    80% 88%,
    75% 100%,
    70% 88%,
    65% 100%,
    60% 88%,
    55% 100%,
    50% 88%,
    45% 100%,
    40% 88%,
    35% 100%,
    30% 88%,
    25% 100%,
    20% 88%,
    15% 100%,
    10% 88%,
    5% 100%,
    0 88%
  );
}

/* Telemóvel: fachada mais baixa e o subtítulo numa linha */
@media (max-width: 639px) {
  .toldo {
    height: 40px;
  }
  .tabuleta {
    margin-top: 24px;
    padding: 8px 14px 10px;
  }
  .tabuleta p {
    font-size: 11px;
    letter-spacing: 0.12em;
  }
  .separadores {
    margin: 14px 12px 0;
  }
  .balcao.a-pagar {
    padding: 12px 14px 14px;
  }
  /* O saco fica acima da aba das Conversas */
  .balcao.com-saco {
    padding-bottom: 54px;
  }
  .talao {
    font-size: 11.5px;
  }
  /* A placa cabe na montra */
  .placa {
    padding: 14px 24px 16px;
  }
  .placa h2 {
    font-size: 34px;
  }
  .placa p {
    font-size: 17px;
  }
}
</style>
