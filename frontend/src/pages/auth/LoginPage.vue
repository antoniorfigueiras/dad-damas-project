<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import AuthPanel from '@/components/layout/AuthPanel.vue'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const email = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)

async function login() {
  busy.value = true
  error.value = ''
  try {
    await authStore.login({ email: email.value, password: password.value })
    router.push(route.query.redirect || { name: 'lobby' })
  } catch (e) {
    error.value =
      e.response?.data?.errors?.email?.[0] ??
      e.response?.data?.message ??
      'Não foi possível iniciar sessão.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthPanel>
    <h1 class="text-2xl font-bold">Entrar</h1>
    <p class="mt-1 text-sm text-muted-foreground">
      Ainda não tens conta?
      <RouterLink
        :to="{ name: 'register', query: route.query }"
        class="font-semibold text-primary hover:underline"
      >
        Regista-te
      </RouterLink>
    </p>
    <form class="mt-6 space-y-4" @submit.prevent="login">
      <div class="space-y-2">
        <Label for="email">Email</Label>
        <Input id="email" v-model="email" type="email" autocomplete="username" required />
      </div>
      <div class="space-y-2">
        <Label for="password">Password</Label>
        <Input
          id="password"
          v-model="password"
          type="password"
          autocomplete="current-password"
          required
        />
      </div>
      <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
      <Button type="submit" size="lg" class="w-full" :disabled="busy">Entrar</Button>
    </form>
    <div class="my-5 flex items-center gap-3 text-xs text-muted-foreground">
      <span class="h-px flex-1 bg-border" /> ou <span class="h-px flex-1 bg-border" />
    </div>
    <Button variant="outline" class="w-full" as-child>
      <RouterLink :to="{ name: 'lobby' }">Jogar como convidado</RouterLink>
    </Button>
  </AuthPanel>
</template>
