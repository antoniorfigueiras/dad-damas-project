<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { UserPlusIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuthStore } from '@/stores/auth'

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
  <Card class="mx-auto mt-6 max-w-sm">
    <CardHeader>
      <CardTitle>Criar conta</CardTitle>
      <CardDescription>O nickname é o nome que os outros jogadores veem.</CardDescription>
    </CardHeader>
    <CardContent>
      <form class="space-y-4" @submit.prevent="register">
        <div v-for="field in fields" :key="field.key" class="space-y-2">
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
        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
        <Button type="submit" class="w-full" :disabled="busy">
          <UserPlusIcon /> Criar conta
        </Button>
      </form>
      <p class="mt-4 text-center text-sm text-muted-foreground">
        Já tens conta?
        <RouterLink :to="{ name: 'login', query: route.query }" class="underline">Entra</RouterLink>
      </p>
    </CardContent>
  </Card>
</template>
