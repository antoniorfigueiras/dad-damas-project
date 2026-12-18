<script setup>
// Ponto 18 — configuração do sistema e de negócio.
// Mostra os valores em vigor, marca o que foi alterado e envia só o que mudou, com motivo obrigatório.
import { computed, onMounted, ref } from 'vue'
import { RotateCcwIcon } from '@lucide/vue'
import AdminTabs from '@/components/admin/AdminTabs.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'
import { SETTING_LABELS, apiError, formatDateTime, formatSettingValue } from '@/lib/admin'

const ALL_SIZES = [4, 8, 16]

const state = ref(null) // resposta da API: values, defaults, groups, changed
const form = ref({}) // cópia editável dos valores
const reason = ref('')
const busy = ref(false)
const loading = ref(true)
const error = ref('')
const success = ref('')

// Copia profunda simples (os valores são números, booleanos, texto ou listas)
const clone = (v) => JSON.parse(JSON.stringify(v))

function apply(data) {
  state.value = data
  form.value = clone(data.values)
}

async function load() {
  loading.value = true
  try {
    apply((await api.get('/admin/settings')).data)
  } catch (e) {
    error.value = apiError(e, 'Não foi possível carregar as definições.')
  } finally {
    loading.value = false
  }
}

// Só as definições que o administrador mexeu neste formulário
const dirty = computed(() => {
  if (!state.value) return {}
  const out = {}
  for (const [key, value] of Object.entries(form.value)) {
    const normalized =
      key === 'announcement' && typeof value === 'string' && !value.trim() ? null : value
    if (JSON.stringify(normalized) !== JSON.stringify(state.value.values[key]))
      out[key] = normalized
  }
  return out
})
const dirtyCount = computed(() => Object.keys(dirty.value).length)
const reasonOk = computed(() => reason.value.trim().length >= 3)

// Diferente do valor por omissão (alterado em algum momento por um administrador)
const isCustom = (key) =>
  state.value &&
  JSON.stringify(state.value.values[key]) !== JSON.stringify(state.value.defaults[key])
const changedInfo = (key) => state.value?.changed?.[key]

// Pré-visualizações, para o administrador perceber o efeito antes de guardar
const rankedPrize = computed(() => {
  const pot = Number(form.value.ranked_entry_fee || 0) * 2
  return pot - Math.floor((pot * Number(form.value.ranked_platform_fee_percent || 0)) / 100)
})
const championPercent = computed(
  () =>
    100 -
    Number(form.value.tournament_finalist_percent || 0) -
    2 * Number(form.value.tournament_semifinalist_percent || 0),
)
const splitInvalid = computed(
  () => championPercent.value < Number(form.value.tournament_finalist_percent || 0),
)

function toggleSize(n) {
  const sizes = new Set(form.value.tournament_sizes)
  sizes.has(n) ? sizes.delete(n) : sizes.add(n)
  form.value.tournament_sizes = [...sizes].sort((a, b) => a - b)
}

function afterSave(data) {
  apply(data)
  reason.value = ''
  success.value = data.ws_notified
    ? 'Definições guardadas e enviadas a todos os jogadores ligados.'
    : 'Definições guardadas. (O servidor WS não respondeu: os jogadores veem as mudanças ao recarregar a página.)'
}

async function save() {
  busy.value = true
  error.value = ''
  success.value = ''
  try {
    afterSave((await api.put('/admin/settings', { ...dirty.value, reason: reason.value })).data)
  } catch (e) {
    error.value = apiError(e, 'Não foi possível guardar.')
  } finally {
    busy.value = false
  }
}

async function reset(group, label) {
  if (!reasonOk.value) {
    error.value = `Escreve o motivo antes de repor os valores de "${label}".`
    return
  }
  busy.value = true
  error.value = ''
  success.value = ''
  try {
    afterSave((await api.post('/admin/settings/reset', { group, reason: reason.value })).data)
  } catch (e) {
    error.value = apiError(e, 'Não foi possível repor os valores.')
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <AdminTabs />

  <p v-if="loading" class="text-sm text-muted-foreground">A carregar…</p>

  <div v-else-if="state" class="space-y-6">
    <p class="text-sm text-muted-foreground">
      As regras de negócio só valem para jogos e torneios <strong>criados depois</strong> da
      alteração: os que já começaram mantêm as regras com que começaram. Fixos (não configuráveis):
      câmbio, taxa de 10% da carteira, limites do gateway e Elo.
    </p>

    <div class="grid gap-6 lg:grid-cols-2">
      <!-- Negócio: jogos competitivos -->
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Jogos competitivos</CardTitle>
            <CardDescription
              >Quem ganha leva {{ rankedPrize }} Coroas (pote menos a taxa).</CardDescription
            >
          </div>
          <!-- Botão à direita do título (o CardHeader é uma grelha) -->
          <CardAction>
            <Button
              variant="ghost"
              size="sm"
              :disabled="busy"
              @click="reset('ranked', 'Jogos competitivos')"
            >
              <RotateCcwIcon class="size-4" /> Omissão
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent class="grid gap-4 sm:grid-cols-2">
          <div
            v-for="key in ['ranked_entry_fee', 'ranked_platform_fee_percent']"
            :key="key"
            class="space-y-1"
          >
            <Label :for="key">{{ SETTING_LABELS[key] }}</Label>
            <Input :id="key" v-model.number="form[key]" type="number" min="0" />
            <p class="text-xs text-muted-foreground">
              Omissão: {{ state.defaults[key] }}
              <Badge v-if="isCustom(key)" variant="outline" class="ml-1">alterado</Badge>
            </p>
          </div>
        </CardContent>
      </Card>

      <!-- Negócio: torneios -->
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Torneios</CardTitle>
            <CardDescription :class="{ 'text-destructive': splitInvalid }">
              O campeão fica com {{ championPercent }}% do prémio{{
                splitInvalid ? ' — menos do que o finalista!' : ''
              }}
            </CardDescription>
          </div>
          <!-- Botão à direita do título (o CardHeader é uma grelha) -->
          <CardAction>
            <Button
              variant="ghost"
              size="sm"
              :disabled="busy"
              @click="reset('tournament', 'Torneios')"
            >
              <RotateCcwIcon class="size-4" /> Omissão
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent class="space-y-4">
          <div class="grid gap-4 sm:grid-cols-3">
            <div
              v-for="key in [
                'tournament_platform_fee_percent',
                'tournament_finalist_percent',
                'tournament_semifinalist_percent',
              ]"
              :key="key"
              class="space-y-1"
            >
              <Label :for="key">{{ SETTING_LABELS[key] }}</Label>
              <Input :id="key" v-model.number="form[key]" type="number" min="0" max="100" />
              <p class="text-xs text-muted-foreground">
                Omissão: {{ state.defaults[key] }}
                <Badge v-if="isCustom(key)" variant="outline" class="ml-1">alterado</Badge>
              </p>
            </div>
          </div>
          <div>
            <p class="mb-1 text-sm font-medium">{{ SETTING_LABELS.tournament_sizes }}</p>
            <div class="flex gap-4">
              <label v-for="n in ALL_SIZES" :key="n" class="flex items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  class="size-4"
                  :checked="form.tournament_sizes.includes(n)"
                  @change="toggleSize(n)"
                />
                {{ n }} jogadores
              </label>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>

    <!-- Sistema -->
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Sistema</CardTitle>
          <CardDescription>Mudanças enviadas na hora a todos os jogadores ligados.</CardDescription>
        </div>
        <!-- Botão à direita do título (o CardHeader é uma grelha) -->
        <CardAction>
          <Button variant="ghost" size="sm" :disabled="busy" @click="reset('system', 'Sistema')">
            <RotateCcwIcon class="size-4" /> Omissão
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent class="grid gap-6 md:grid-cols-2">
        <div class="space-y-3">
          <label
            v-for="key in [
              'maintenance',
              'registration_open',
              'purchases_enabled',
              'withdrawals_enabled',
            ]"
            :key="key"
            class="flex items-start gap-2 text-sm"
          >
            <input v-model="form[key]" type="checkbox" class="mt-0.5 size-4" />
            <span>
              <span class="font-medium">{{ SETTING_LABELS[key] }}</span>
              <Badge v-if="isCustom(key)" variant="outline" class="ml-1">alterado</Badge>
              <span v-if="changedInfo(key)" class="block text-xs text-muted-foreground">
                por
                {{ changedInfo(key).updated_by_nickname ?? changedInfo(key).updated_by_name }} em
                {{ formatDateTime(changedInfo(key).updated_at) }}
              </span>
            </span>
          </label>
        </div>
        <div class="space-y-1">
          <Label for="announcement">{{ SETTING_LABELS.announcement }}</Label>
          <textarea
            id="announcement"
            v-model="form.announcement"
            rows="3"
            maxlength="200"
            placeholder="Ex.: Manutenção às 22h. Vazio = sem aviso."
            class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <p class="text-xs text-muted-foreground">
            Aparece numa faixa no topo de todas as páginas.
          </p>
        </div>
      </CardContent>
    </Card>

    <!-- Guardar: motivo obrigatório (fica no registo de ações com os valores antes e depois) -->
    <Card>
      <CardContent class="space-y-3 pt-6">
        <div v-if="dirtyCount" class="text-sm">
          <span class="font-medium">A alterar:</span>
          <span v-for="(value, key) in dirty" :key="key" class="ml-2 inline-block">
            {{ SETTING_LABELS[key] }}: {{ formatSettingValue(state.values[key]) }} →
            <strong>{{ formatSettingValue(value) }}</strong>
          </span>
        </div>
        <Label for="reason">Motivo (obrigatório)</Label>
        <textarea
          id="reason"
          v-model="reason"
          rows="2"
          maxlength="500"
          placeholder="Ex.: Promoção de Natal: inscrição mais barata"
          class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
        <p v-if="success" class="text-sm font-semibold text-moss">{{ success }}</p>
        <div class="flex justify-end gap-2">
          <Button
            variant="outline"
            :disabled="busy || !dirtyCount"
            @click="form = clone(state.values)"
            >Desfazer</Button
          >
          <Button :disabled="busy || !dirtyCount || !reasonOk || splitInvalid" @click="save">
            {{
              busy
                ? 'A guardar…'
                : `Guardar ${dirtyCount || ''} ${dirtyCount === 1 ? 'alteração' : 'alterações'}`
            }}
          </Button>
        </div>
      </CardContent>
    </Card>
  </div>

  <p v-else-if="error" class="text-sm text-destructive">{{ error }}</p>
</template>
