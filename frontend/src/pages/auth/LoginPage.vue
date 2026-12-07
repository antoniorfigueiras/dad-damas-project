<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { LogInIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
  <Card class="mx-auto mt-6 max-w-sm">
    <CardHeader>
      <CardTitle>Entrar</CardTitle>
      <CardDescription>Entra com a tua conta para jogar competitivos e torneios.</CardDescription>
    </CardHeader>
    <CardContent>
      <form class="space-y-4" @submit.prevent="login">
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
        <Button type="submit" class="w-full" :disabled="busy"><LogInIcon /> Entrar</Button>
      </form>
      <p class="mt-4 text-center text-sm text-muted-foreground">
        Ainda não tens conta?
        <RouterLink :to="{ name: 'register', query: route.query }" class="underline">
          Regista-te
        </RouterLink>
      </p>
    </CardContent>
  </Card>
</template>
