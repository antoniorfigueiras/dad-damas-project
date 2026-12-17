<script setup>
// Ponto 17 — lista de utilizadores (pesquisa, filtros, paginação) e criação de administradores
import { onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { PlusIcon, SearchIcon } from '@lucide/vue'
import AdminTabs from '@/components/admin/AdminTabs.vue'
import UserAvatar from '@/components/layout/UserAvatar.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { api } from '@/lib/api'
import { USER_TYPES, apiError, formatDateTime, userStatus } from '@/lib/admin'

const router = useRouter()

// Filtros e resultados
const search = ref('')
const type = ref('')
const status = ref('')
const users = ref([])
const page = ref(1)
const lastPage = ref(1)
const total = ref(0)
const loading = ref(true)
const error = ref('')

const selectClass =
  'h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

async function load(newPage = 1) {
  loading.value = true
  error.value = ''
  try {
    const params = { page: newPage }
    if (search.value.trim()) params.q = search.value.trim()
    if (type.value) params.type = type.value
    if (status.value) params.status = status.value
    const response = await api.get('/admin/users', { params })
    users.value = response.data.data
    page.value = response.data.current_page
    lastPage.value = response.data.last_page
    total.value = response.data.total
  } catch (e) {
    error.value = apiError(e, 'Não foi possível carregar os utilizadores.')
  } finally {
    loading.value = false
  }
}

// Pesquisa com um pequeno atraso, para não pedir à API a cada letra
let searchTimer = null
watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => load(1), 300)
})
watch([type, status], () => load(1))
onMounted(() => load(1))

const openUser = (user) => router.push({ name: 'admin-user', params: { id: user.id } })

// ---------- Novo administrador ----------
const showForm = ref(false)
const form = ref({ name: '', email: '', nickname: '', password: '', password_confirmation: '' })
const formError = ref('')
const formSuccess = ref('')
const busy = ref(false)

async function createAdmin() {
  busy.value = true
  formError.value = ''
  formSuccess.value = ''
  try {
    const response = await api.post('/admin/admins', form.value)
    formSuccess.value = `Administrador ${response.data.nickname} criado.`
    form.value = { name: '', email: '', nickname: '', password: '', password_confirmation: '' }
    load(1)
  } catch (e) {
    formError.value = apiError(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AdminTabs />

  <div class="mb-4 flex flex-wrap items-center gap-2">
    <div class="relative min-w-56 flex-1">
      <SearchIcon class="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
      <Input v-model="search" class="pl-8" placeholder="Pesquisar nome, email ou nickname" />
    </div>
    <select v-model="type" :class="selectClass" aria-label="Tipo">
      <option value="">Todos os tipos</option>
      <option v-for="(label, value) in USER_TYPES" :key="value" :value="value">{{ label }}</option>
    </select>
    <select v-model="status" :class="selectClass" aria-label="Estado">
      <option value="">Ativas e bloqueadas</option>
      <option value="active">Só ativas</option>
      <option value="blocked">Só bloqueadas</option>
      <option value="deleted">Apagadas</option>
    </select>
    <Button variant="outline" @click="showForm = !showForm"><PlusIcon /> Novo administrador</Button>
  </div>

  <!-- Formulário de novo administrador (conta nova, sem carteira) -->
  <Card v-if="showForm" class="mb-4">
    <CardHeader>
      <CardTitle>Novo administrador</CardTitle>
      <CardDescription>Os administradores não têm carteira nem jogam competitivos.</CardDescription>
    </CardHeader>
    <CardContent>
      <form class="grid gap-3 sm:grid-cols-2" @submit.prevent="createAdmin">
        <div class="space-y-1">
          <Label for="a-name">Nome</Label>
          <Input id="a-name" v-model="form.name" required />
        </div>
        <div class="space-y-1">
          <Label for="a-nick">Nickname</Label>
          <Input id="a-nick" v-model="form.nickname" maxlength="20" required />
        </div>
        <div class="space-y-1 sm:col-span-2">
          <Label for="a-email">Email</Label>
          <Input id="a-email" v-model="form.email" type="email" required />
        </div>
        <div class="space-y-1">
          <Label for="a-pass">Password</Label>
          <Input id="a-pass" v-model="form.password" type="password" minlength="6" required />
        </div>
        <div class="space-y-1">
          <Label for="a-pass2">Confirmar password</Label>
          <Input id="a-pass2" v-model="form.password_confirmation" type="password" required />
        </div>
        <p v-if="formError" class="text-sm text-destructive sm:col-span-2">{{ formError }}</p>
        <p v-if="formSuccess" class="text-sm text-emerald-600 sm:col-span-2">{{ formSuccess }}</p>
        <div class="sm:col-span-2">
          <Button type="submit" :disabled="busy">Criar administrador</Button>
        </div>
      </form>
    </CardContent>
  </Card>

  <p
    v-if="error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ error }}
  </p>

  <Card>
    <CardContent>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Utilizador</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead class="text-right">Saldo</TableHead>
            <TableHead class="text-right">Rating</TableHead>
            <TableHead>Registo</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableEmpty v-if="!loading && !users.length" :colspan="7">
            Nenhum utilizador encontrado.
          </TableEmpty>
          <!-- Clicar numa linha abre a ficha do utilizador -->
          <TableRow
            v-for="u in users"
            :key="u.id"
            class="cursor-pointer hover:bg-muted/60"
            @click="openUser(u)"
          >
            <TableCell>
              <div class="flex items-center gap-2">
                <UserAvatar :user="u" class="size-7" />
                <div>
                  <p class="font-medium">{{ u.nickname ?? u.name }}</p>
                  <p class="text-xs text-muted-foreground">{{ u.name }}</p>
                </div>
              </div>
            </TableCell>
            <TableCell class="text-sm">{{ u.email }}</TableCell>
            <TableCell>
              <Badge :variant="u.type === 'A' ? 'default' : 'outline'">{{ USER_TYPES[u.type] }}</Badge>
            </TableCell>
            <TableCell>
              <Badge :variant="userStatus(u).variant">{{ userStatus(u).label }}</Badge>
            </TableCell>
            <TableCell class="text-right tabular-nums">
              {{ u.type === 'P' ? u.coins_balance : '—' }}
            </TableCell>
            <TableCell class="text-right tabular-nums">{{ u.type === 'P' ? u.rating : '—' }}</TableCell>
            <TableCell class="text-sm">{{ formatDateTime(u.created_at) }}</TableCell>
          </TableRow>
        </TableBody>
      </Table>

      <!-- Paginação -->
      <div class="mt-4 flex items-center justify-between text-sm text-muted-foreground">
        <span>{{ total }} utilizador(es)</span>
        <div class="flex items-center gap-2">
          <Button size="sm" variant="outline" :disabled="page <= 1" @click="load(page - 1)">
            Anterior
          </Button>
          <span>{{ page }} / {{ lastPage }}</span>
          <Button size="sm" variant="outline" :disabled="page >= lastPage" @click="load(page + 1)">
            Seguinte
          </Button>
        </div>
      </div>
    </CardContent>
  </Card>
</template>
