<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import AuthPanel from '@/components/layout/AuthPanel.vue'
import { useAuthStore } from '@/stores/auth'
import { useSettingsStore } from '@/stores/settings'

// Ponto 18: registo aberto ou fechado pelo administrador
const settingsStore = useSettingsStore()
const registrationClosed = computed(() => settingsStore.settings?.registration_open === false)
onMounted(() => settingsStore.load().catch(() => {}))

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const form = ref({
  name: '',
  nickname: '',
  email: '',
  password: '',
  password_confirmation: '',
})
const errors = ref({})
const error = ref('')
const busy = ref(false)

const fields = [
  { key: 'name', label: 'Nome', type: 'text', autocomplete: 'name', maxlength: 255 },
  { key: 'nickname', label: 'Nickname', type: 'text', autocomplete: 'nickname', maxlength: 20 },
  { key: 'email', label: 'Email', type: 'email', autocomplete: 'email' },
  { key: 'password', label: 'Password', type: 'password', autocomplete: 'new-password' },
  {
    key: 'password_confirmation',
    label: 'Confirmar password',
    type: 'password',
    autocomplete: 'new-password',
  },
]

async function register() {
  busy.value = true
  errors.value = {}
  error.value = ''
  try {
    await authStore.register(form.value)
    router.push(route.query.redirect || { name: 'lobby' })
  } catch (e) {
    errors.value = e.response?.data?.errors ?? {}
    if (!e.response?.data?.errors) {
      error.value = e.response?.data?.message ?? 'Não foi possível criar a conta.'
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthPanel>
    <h1 class="text-2xl font-bold">Criar conta</h1>
    <p class="mt-1 text-sm text-muted-foreground">
      Já tens conta?
      <RouterLink
        :to="{ name: 'login', query: route.query }"
        class="font-semibold text-primary hover:underline"
      >
        Entra
      </RouterLink>
      · O nickname é o nome que os outros jogadores veem.
    </p>
    <!-- Ponto 18: o administrador pode fechar o registo -->
    <p
      v-if="registrationClosed"
      class="mt-6 rounded-md bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive"
    >
      O registo de novas contas está fechado de momento. Tenta mais tarde.
    </p>
    <form v-else class="mt-6 grid gap-4 sm:grid-cols-2" @submit.prevent="register">
      <div
        v-for="field in fields"
        :key="field.key"
        class="space-y-2"
        :class="field.key === 'email' ? 'sm:col-span-2' : ''"
      >
        <Label :for="field.key">{{ field.label }}</Label>
        <Input
          :id="field.key"
          v-model="form[field.key]"
          :type="field.type"
          :autocomplete="field.autocomplete"
          :maxlength="field.maxlength"
          required
        />
        <p v-if="errors[field.key]" class="text-xs text-destructive">
          {{ errors[field.key][0] }}
        </p>
      </div>
      <p v-if="error" class="text-sm text-destructive sm:col-span-2">{{ error }}</p>
      <Button type="submit" size="lg" class="w-full sm:col-span-2" :disabled="busy">
        Criar conta
      </Button>
    </form>
  </AuthPanel>
</template>
