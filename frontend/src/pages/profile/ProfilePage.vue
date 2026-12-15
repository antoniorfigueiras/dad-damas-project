<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useFileDialog } from '@vueuse/core'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import PageHeader from '@/components/layout/PageHeader.vue'
import ResultStamp from '@/components/layout/ResultStamp.vue'
import UserAvatar from '@/components/layout/UserAvatar.vue'
import MyCollection from '@/components/shop/MyCollection.vue'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const authStore = useAuthStore()

const user = computed(() => authStore.user)
const isPlayer = computed(() => user.value?.type === 'P')
const stats = ref(null)

// Estado de cada cartão: a guardar, erros por campo e mensagem final
const newState = () => ({ busy: false, errors: {}, error: '', ok: '' })
const photoState = ref(newState())
const dataState = ref(newState())
const passwordState = ref(newState())
const deleteState = ref(newState())

async function run(state, action, okMessage) {
  state.value = { ...newState(), busy: true }
  try {
    await action()
    state.value.ok = okMessage
    return true
  } catch (e) {
    state.value.errors = e.response?.data?.errors ?? {}
    state.value.error = e.response?.data?.errors
      ? ''
      : (e.response?.data?.message ?? 'Não foi possível guardar.')
    return false
  } finally {
    state.value.busy = false
  }
}

// ---------- Foto ----------
const { files, open, reset } = useFileDialog({
  accept: 'image/jpeg,image/png,image/gif',
  multiple: false,
})
const preview = ref(null)

watch(files, (list) => {
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = list?.length ? URL.createObjectURL(list[0]) : null
  photoState.value = newState()
})

async function savePhoto() {
  const done = await run(photoState, () => authStore.uploadPhoto(files.value[0]), 'Foto guardada.')
  if (done) reset()
}

const removePhoto = () => run(photoState, authStore.removePhoto, 'Foto removida.')

// ---------- Dados ----------
const form = ref({ name: '', nickname: '', email: '' })

// Preenche o formulário uma vez por utilizador (guardar a foto não apaga o que se está a escrever)
watch(
  () => user.value?.id,
  () => {
    const u = user.value
    if (u) form.value = { name: u.name ?? '', nickname: u.nickname ?? '', email: u.email ?? '' }
  },
  { immediate: true },
)

const saveData = () => run(dataState, () => authStore.updateProfile(form.value), 'Dados guardados.')

// ---------- Password ----------
const passwords = ref({ current_password: '', password: '', password_confirmation: '' })

async function savePassword() {
  const done = await run(
    passwordState,
    () => authStore.updateProfile(passwords.value),
    'Password alterada.',
  )
  if (done) passwords.value = { current_password: '', password: '', password_confirmation: '' }
}

// ---------- Apagar conta ----------
const deletePassword = ref('')

async function deleteAccount() {
  if (!confirm('Apagar a conta? As tuas Coroas perdem-se e não é possível voltar atrás.')) return
  const done = await run(deleteState, () => authStore.deleteAccount(deletePassword.value), '')
  if (done) router.push({ name: 'lobby' })
}

onMounted(async () => {
  authStore.fetchUser().catch(() => {})
  if (isPlayer.value) {
    stats.value = (await api.get('/users/me/statistics').catch(() => null))?.data ?? null
  }
})

onUnmounted(() => {
  if (preview.value) URL.revokeObjectURL(preview.value)
})
</script>

<template>
  <PageHeader title="Perfil" subtitle="Ficha de sócio" />

  <div
    v-if="user"
    class="grid grid-cols-1 items-start gap-8 md:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]"
  >
    <!-- O cartão acompanha o scroll enquanto se preenchem os formulários ao lado -->
    <div class="space-y-5 md:sticky md:top-6">
      <!-- Cartão de sócio -->
      <div
        class="-rotate-1 overflow-hidden rounded-lg border border-[#c9bda4] bg-card shadow-[0_12px_24px_rgba(60,45,20,.2)]"
      >
        <div
          class="azulejos flex items-center justify-between border-b-[3px] border-primary px-4 py-3"
        >
          <span
            class="border-2 border-double border-primary bg-card px-3 py-0.5 font-heading text-xs font-bold tracking-[.14em] text-primary uppercase"
          >
            Cartão de sócio
          </span>
          <span
            class="border-2 border-double border-primary bg-card px-3 py-0.5 font-mono text-xs font-bold text-primary"
          >
            N.º {{ String(user.id).padStart(4, '0') }}
          </span>
        </div>
        <div class="flex gap-5 px-5 pt-5 pb-4">
          <!-- Foto: as ações ficam na margem da fotografia -->
          <div class="w-[124px] shrink-0">
            <div class="bg-white p-1.5 pb-1 shadow-md">
              <UserAvatar
                :user="user"
                :src="preview"
                class="size-28 rounded-none border-0 text-4xl [&_[data-slot=avatar-fallback]]:rounded-none"
              />
              <p
                class="mt-1 flex justify-center gap-1.5 text-[11px] leading-4 text-muted-foreground [&_button]:text-primary [&_button]:underline [&_button]:decoration-dotted [&_button]:underline-offset-2 [&_button:disabled]:opacity-50 [&_button:hover]:decoration-solid"
              >
                <template v-if="files?.length">
                  <button type="button" :disabled="photoState.busy" @click="savePhoto">
                    guardar
                  </button>
                  ·
                  <button type="button" @click="reset">cancelar</button>
                </template>
                <template v-else>
                  <button type="button" @click="open">
                    {{ user.photo_avatar_filename ? 'mudar' : 'mudar foto' }}
                  </button>
                  <template v-if="user.photo_avatar_filename">
                    ·
                    <button type="button" :disabled="photoState.busy" @click="removePhoto">
                      remover
                    </button>
                  </template>
                </template>
              </p>
            </div>
            <p class="mt-2 text-center text-[10px] leading-snug text-muted-foreground">
              JPG, PNG ou GIF, até 2 MB.
            </p>
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate font-heading text-2xl font-bold">{{ user.name }}</p>
            <dl class="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt class="text-xs tracking-wider text-muted-foreground uppercase">Nickname</dt>
              <dd class="font-semibold">{{ user.nickname ?? '–' }}</dd>
              <template v-if="isPlayer">
                <dt class="text-xs tracking-wider text-muted-foreground uppercase">Rating</dt>
                <dd class="font-semibold">{{ user.rating }}</dd>
                <dt class="text-xs tracking-wider text-muted-foreground uppercase">Coroas</dt>
                <dd class="font-semibold">{{ user.coins_balance }}</dd>
              </template>
            </dl>
            <ResultStamp :kind="isPlayer ? 'win' : 'draw'" class="mt-3">
              {{ isPlayer ? 'Jogador' : 'Administrador' }}
            </ResultStamp>
          </div>
        </div>
        <div class="mx-5 border-b border-[#c9bda4] pb-0.5 font-hand text-2xl">
          {{ user.name }}
        </div>
        <p class="mx-5 mb-4 text-[11px] text-muted-foreground">assinatura</p>
        <div
          class="flex justify-between bg-primary px-5 py-2 font-mono text-xs font-bold tracking-[.14em] text-white"
        >
          <span>DAMA LUSA</span>
          <span>CLUBE DE DAMAS</span>
        </div>
      </div>

      <!-- Resposta ao guardar a foto -->
      <div
        v-if="photoState.errors.photo || photoState.error || photoState.ok"
        class="-mt-2 px-5 text-xs"
      >
        <p v-if="photoState.errors.photo" class="text-destructive">
          {{ photoState.errors.photo[0] }}
        </p>
        <p v-if="photoState.error" class="text-destructive">{{ photoState.error }}</p>
        <p v-if="photoState.ok" class="font-semibold text-moss">{{ photoState.ok }}</p>
      </div>

      <!-- Resumo dos jogos -->
      <Card v-if="isPlayer && stats" class="grid grid-cols-2 gap-0 divide-x py-0 text-center">
        <div class="py-4">
          <p class="font-heading text-3xl font-bold">{{ stats.games_played }}</p>
          <p class="text-xs text-muted-foreground">jogos</p>
        </div>
        <div class="py-4">
          <p class="font-heading text-3xl font-bold">{{ stats.wins }}</p>
          <p class="text-xs text-muted-foreground">vitórias ({{ stats.win_rate }}%)</p>
        </div>
      </Card>
    </div>

    <div class="space-y-6">
      <Card class="gap-0 py-0">
        <h2 class="ficha-titulo">Dados da conta</h2>
        <form class="space-y-4 p-5" @submit.prevent="saveData">
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-2">
              <Label for="name">Nome</Label>
              <Input
                id="name"
                class="h-10 font-hand text-lg text-primary md:text-lg"
                v-model="form.name"
                maxlength="255"
                required
              />
              <p v-if="dataState.errors.name" class="text-xs text-destructive">
                {{ dataState.errors.name[0] }}
              </p>
            </div>
            <div class="space-y-2">
              <Label for="nickname">Nickname</Label>
              <Input
                id="nickname"
                class="h-10 font-hand text-lg text-primary md:text-lg"
                v-model="form.nickname"
                maxlength="20"
                required
              />
              <p v-if="dataState.errors.nickname" class="text-xs text-destructive">
                {{ dataState.errors.nickname[0] }}
              </p>
            </div>
          </div>
          <div class="space-y-2">
            <Label for="email">Email</Label>
            <Input
              id="email"
              class="h-10 font-hand text-lg text-primary md:text-lg"
              v-model="form.email"
              type="email"
              required
            />
            <p v-if="dataState.errors.email" class="text-xs text-destructive">
              {{ dataState.errors.email[0] }}
            </p>
          </div>
          <div class="flex items-center gap-3">
            <Button type="submit" :disabled="dataState.busy">Guardar</Button>
            <p v-if="dataState.ok" class="text-sm font-semibold text-moss">{{ dataState.ok }}</p>
            <p v-if="dataState.error" class="text-sm text-destructive">{{ dataState.error }}</p>
          </div>
        </form>
      </Card>

      <Card class="gap-0 py-0">
        <h2 class="ficha-titulo">Mudar a password</h2>
        <form class="space-y-4 p-5" @submit.prevent="savePassword">
          <div class="space-y-2">
            <Label for="current">Password atual</Label>
            <Input
              id="current"
              class="h-10 font-hand text-lg text-primary md:text-lg"
              v-model="passwords.current_password"
              type="password"
              autocomplete="current-password"
              required
            />
            <p v-if="passwordState.errors.current_password" class="text-xs text-destructive">
              {{ passwordState.errors.current_password[0] }}
            </p>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-2">
              <Label for="new">Nova password</Label>
              <Input
                id="new"
                class="h-10 font-hand text-lg text-primary md:text-lg"
                v-model="passwords.password"
                type="password"
                autocomplete="new-password"
                required
              />
            </div>
            <div class="space-y-2">
              <Label for="confirm">Confirmar</Label>
              <Input
                id="confirm"
                class="h-10 font-hand text-lg text-primary md:text-lg"
                v-model="passwords.password_confirmation"
                type="password"
                autocomplete="new-password"
                required
              />
            </div>
          </div>
          <p v-if="passwordState.errors.password" class="text-xs text-destructive">
            {{ passwordState.errors.password[0] }}
          </p>
          <div class="flex items-center gap-3">
            <Button type="submit" variant="outline" :disabled="passwordState.busy">
              Mudar password
            </Button>
            <p v-if="passwordState.ok" class="text-sm font-semibold text-moss">
              {{ passwordState.ok }}
            </p>
            <p v-if="passwordState.error" class="text-sm text-destructive">
              {{ passwordState.error }}
            </p>
          </div>
        </form>
      </Card>

      <Card v-if="isPlayer" class="gap-0 border-[#dcb3a7] py-0">
        <h2 class="ficha-titulo text-brick">Apagar a conta</h2>
        <div class="p-5">
          <p class="text-sm text-ink-soft">
            Os teus jogos ficam no histórico, mas perdes a conta e as Coroas que tiveres.
          </p>
          <form class="mt-4 flex flex-wrap items-end gap-3" @submit.prevent="deleteAccount">
            <div class="space-y-2">
              <Label for="delete-password">Password</Label>
              <Input
                id="delete-password"
                class="h-10 font-hand text-lg text-primary md:text-lg"
                v-model="deletePassword"
                type="password"
                autocomplete="current-password"
                required
              />
            </div>
            <Button type="submit" variant="destructive" :disabled="deleteState.busy">
              Apagar conta
            </Button>
          </form>
          <p v-if="deleteState.error" class="mt-2 text-sm text-destructive">
            {{ deleteState.error }}
          </p>
        </div>
      </Card>
    </div>
  </div>

  <!-- O que se comprou na papelaria -->
  <MyCollection v-if="user && isPlayer" class="mt-8" />
</template>
