<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useFileDialog } from '@vueuse/core'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import UserAvatar from '@/components/layout/UserAvatar.vue'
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
  if (!confirm('Apagar a conta? Os teus Peões perdem-se e não é possível voltar atrás.')) return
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
  <div class="mb-6">
    <h2 class="text-2xl font-semibold">Perfil</h2>
    <p class="text-sm text-muted-foreground">
      A tua foto e o teu nickname são o que os outros jogadores veem.
    </p>
  </div>

  <div v-if="user" class="grid grid-cols-1 items-start gap-6 md:grid-cols-[20rem_minmax(0,1fr)]">
    <div class="space-y-6">
      <Card>
        <CardContent class="flex flex-col items-center gap-4 text-center">
          <UserAvatar :user="user" :src="preview" class="size-32 text-4xl" />
          <div>
            <p class="font-heading text-lg font-bold">{{ user.nickname ?? user.name }}</p>
            <p class="text-sm text-muted-foreground">{{ user.name }}</p>
          </div>

          <div class="flex flex-wrap justify-center gap-2">
            <template v-if="files?.length">
              <Button size="sm" :disabled="photoState.busy" @click="savePhoto">Guardar foto</Button>
              <Button size="sm" variant="ghost" @click="reset">Cancelar</Button>
            </template>
            <template v-else>
              <Button size="sm" variant="outline" @click="open">Escolher foto</Button>
              <Button
                v-if="user.photo_avatar_filename"
                size="sm"
                variant="ghost"
                :disabled="photoState.busy"
                @click="removePhoto"
              >
                Remover
              </Button>
            </template>
          </div>
          <p class="text-xs text-muted-foreground">JPG, PNG ou GIF, até 2 MB.</p>
          <p v-if="photoState.errors.photo" class="text-xs text-destructive">
            {{ photoState.errors.photo[0] }}
          </p>
          <p v-if="photoState.error" class="text-xs text-destructive">{{ photoState.error }}</p>
          <p v-if="photoState.ok" class="text-xs text-primary">{{ photoState.ok }}</p>
        </CardContent>
      </Card>

      <Card v-if="isPlayer">
        <CardHeader>
          <CardTitle>Resumo</CardTitle>
        </CardHeader>
        <CardContent class="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p class="text-muted-foreground">Rating</p>
            <p class="text-lg font-semibold">{{ user.rating }}</p>
          </div>
          <div>
            <p class="text-muted-foreground">Peões</p>
            <p class="text-lg font-semibold">{{ user.coins_balance }}</p>
          </div>
          <template v-if="stats">
            <div>
              <p class="text-muted-foreground">Jogos</p>
              <p class="text-lg font-semibold">{{ stats.games_played }}</p>
            </div>
            <div>
              <p class="text-muted-foreground">Vitórias</p>
              <p class="text-lg font-semibold">
                {{ stats.wins }}
                <span class="text-xs font-normal text-muted-foreground">
                  ({{ stats.win_rate }}%)
                </span>
              </p>
            </div>
          </template>
        </CardContent>
      </Card>
    </div>

    <div class="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Dados da conta</CardTitle>
        </CardHeader>
        <CardContent>
          <form class="space-y-4" @submit.prevent="saveData">
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="space-y-2">
                <Label for="name">Nome</Label>
                <Input id="name" v-model="form.name" maxlength="255" required />
                <p v-if="dataState.errors.name" class="text-xs text-destructive">
                  {{ dataState.errors.name[0] }}
                </p>
              </div>
              <div class="space-y-2">
                <Label for="nickname">Nickname</Label>
                <Input id="nickname" v-model="form.nickname" maxlength="20" required />
                <p v-if="dataState.errors.nickname" class="text-xs text-destructive">
                  {{ dataState.errors.nickname[0] }}
                </p>
              </div>
            </div>
            <div class="space-y-2">
              <Label for="email">Email</Label>
              <Input id="email" v-model="form.email" type="email" required />
              <p v-if="dataState.errors.email" class="text-xs text-destructive">
                {{ dataState.errors.email[0] }}
              </p>
            </div>
            <div class="flex items-center gap-3">
              <Button type="submit" :disabled="dataState.busy">Guardar</Button>
              <p v-if="dataState.ok" class="text-sm text-primary">{{ dataState.ok }}</p>
              <p v-if="dataState.error" class="text-sm text-destructive">{{ dataState.error }}</p>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
        </CardHeader>
        <CardContent>
          <form class="space-y-4" @submit.prevent="savePassword">
            <div class="space-y-2">
              <Label for="current">Password atual</Label>
              <Input
                id="current"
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
              <Button type="submit" :disabled="passwordState.busy">Mudar password</Button>
              <p v-if="passwordState.ok" class="text-sm text-primary">{{ passwordState.ok }}</p>
              <p v-if="passwordState.error" class="text-sm text-destructive">
                {{ passwordState.error }}
              </p>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card v-if="isPlayer">
        <CardHeader>
          <CardTitle>Apagar conta</CardTitle>
          <CardDescription>
            Os teus jogos ficam no histórico, mas perdes a conta e os Peões que tiveres.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form class="flex flex-wrap items-end gap-3" @submit.prevent="deleteAccount">
            <div class="space-y-2">
              <Label for="delete-password">Password</Label>
              <Input
                id="delete-password"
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
        </CardContent>
      </Card>
    </div>
  </div>
</template>
