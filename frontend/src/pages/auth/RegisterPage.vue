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
// Número de sócio no carimbo, antes de ir para o lobby
const memberNo = ref(null)

const fields = [
  { key: 'name', label: 'Nome', type: 'text', autocomplete: 'name', maxlength: 255 },
  {
    key: 'nickname',
    label: 'Nickname',
    type: 'text',
    autocomplete: 'nickname',
    maxlength: 20,
    hint: 'o nome que os outros jogadores veem',
  },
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
    memberNo.value = authStore.user?.id
    await new Promise((resolve) => setTimeout(resolve, 900))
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
  <AuthPanel title="Proposta de sócio" note="criar conta">
    <!-- O administrador pode fechar o registo -->
    <p
      v-if="registrationClosed"
      class="rounded-md bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive"
    >
      O registo de novas contas está fechado de momento. Tenta mais tarde.
    </p>
    <form v-else class="grid gap-x-6 gap-y-5 sm:grid-cols-2" @submit.prevent="register">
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
          class="h-10 font-hand text-lg text-primary md:text-lg"
        />
        <p v-if="errors[field.key]" class="text-xs text-destructive">
          {{ errors[field.key][0] }}
        </p>
        <p v-else-if="field.hint" class="text-xs text-muted-foreground">{{ field.hint }}</p>
      </div>
      <p v-if="error" class="text-sm text-destructive sm:col-span-2">{{ error }}</p>
      <Button type="submit" size="lg" class="w-full sm:col-span-2" :disabled="busy">
        Criar conta
      </Button>
    </form>
    <p class="mt-4 border-t pt-3 text-sm text-muted-foreground">
      Já és sócio?
      <RouterLink
        :to="{ name: 'login', query: route.query }"
        class="font-semibold text-primary hover:underline"
      >
        Entra
      </RouterLink>
    </p>
    <!-- Conta criada: carimbo com o número de sócio -->
    <div
      v-if="memberNo"
      class="carimbo absolute right-6 bottom-18 rotate-[-8deg] border-[3px] border-double border-moss bg-white/60 px-3.5 pt-1.5 pb-1 text-center text-[13px] leading-tight font-extrabold tracking-[.14em] text-moss uppercase"
    >
      Sócio n.º
      <b class="block font-heading text-2xl tracking-wide">{{ memberNo }}</b>
      admitido
    </div>
  </AuthPanel>
</template>
