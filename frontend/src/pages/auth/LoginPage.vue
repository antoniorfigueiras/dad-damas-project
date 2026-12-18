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
  <AuthPanel title="Entrar" note="sócios do clube">
    <form class="space-y-5" @submit.prevent="login">
      <div class="space-y-2">
        <Label for="email">Email</Label>
        <Input
          id="email"
          v-model="email"
          type="email"
          autocomplete="username"
          required
          class="h-10 font-hand text-lg text-primary md:text-lg"
        />
      </div>
      <div class="space-y-2">
        <Label for="password">Password</Label>
        <Input
          id="password"
          v-model="password"
          type="password"
          autocomplete="current-password"
          required
          class="h-10 font-hand text-lg text-primary md:text-lg"
        />
      </div>
      <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
      <Button type="submit" size="lg" class="w-full" :disabled="busy">Entrar</Button>
    </form>
    <p class="mt-5 mb-3.5 flex items-center gap-3 rotulo">
      <span class="flex-1 border-t-[3px] border-double border-[#c9b995]" /> ou
      <span class="flex-1 border-t-[3px] border-double border-[#c9b995]" />
    </p>
    <p class="font-hand text-lg text-primary">
      Sem conta?
      <RouterLink
        :to="{ name: 'lobby' }"
        class="underline decoration-dotted underline-offset-4 hover:decoration-solid"
      >
        Joga já como convidado
      </RouterLink>
    </p>
    <p class="mt-4 border-t pt-3 text-sm text-muted-foreground">
      Ainda não és sócio?
      <RouterLink
        :to="{ name: 'register', query: route.query }"
        class="font-semibold text-primary hover:underline"
      >
        Regista-te
      </RouterLink>
    </p>
  </AuthPanel>
</template>
