<script setup>
// Registo de todas as ações dos administradores (só leitura)
import { onMounted, ref, watch } from 'vue'
import AdminTabs from '@/components/admin/AdminTabs.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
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
import { ADMIN_ACTIONS, apiError, describeSettingChanges, formatDateTime } from '@/lib/admin'
import { playerName } from '@/lib/history'

const logs = ref([])
const action = ref('')
const page = ref(1)
const lastPage = ref(1)
const loading = ref(true)
const error = ref('')

const selectClass =
  'h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

async function load(newPage = 1) {
  loading.value = true
  error.value = ''
  try {
    const params = { page: newPage }
    if (action.value) params.action = action.value
    const response = await api.get('/admin/logs', { params })
    logs.value = response.data.data
    page.value = response.data.current_page
    lastPage.value = response.data.last_page
  } catch (e) {
    error.value = apiError(e, 'Não foi possível carregar o registo.')
  } finally {
    loading.value = false
  }
}

watch(action, () => load(1))
onMounted(() => load(1))
</script>

<template>
  <AdminTabs />

  <div class="mb-4 flex justify-end">
    <select v-model="action" :class="selectClass" aria-label="Ação">
      <option value="">Todas as ações</option>
      <option v-for="(label, value) in ADMIN_ACTIONS" :key="value" :value="value">
        {{ label }}
      </option>
    </select>
  </div>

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
            <TableHead>Data</TableHead>
            <TableHead>Administrador</TableHead>
            <TableHead>Ação</TableHead>
            <TableHead>Utilizador</TableHead>
            <TableHead>Motivo</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableEmpty v-if="!loading && !logs.length" :colspan="5"
            >Ainda não há ações registadas.</TableEmpty
          >
          <TableRow v-for="log in logs" :key="log.id">
            <TableCell class="text-sm whitespace-nowrap">{{
              formatDateTime(log.created_at)
            }}</TableCell>
            <TableCell>{{ playerName(log.admin) }}</TableCell>
            <TableCell
              ><Badge variant="outline">{{
                ADMIN_ACTIONS[log.action] ?? log.action
              }}</Badge></TableCell
            >
            <TableCell>
              <RouterLink
                v-if="log.target"
                :to="{ name: 'admin-user', params: { id: log.target.id } }"
                class="hover:underline"
              >
                {{ playerName(log.target) }}
              </RouterLink>
              <span v-else class="text-muted-foreground">—</span>
            </TableCell>
            <TableCell class="max-w-72 text-sm text-muted-foreground">
              {{ log.reason ?? '—' }}
              <!-- Ponto 18: valores antes → depois -->
              <span v-if="log.data?.changes" class="mt-1 block text-xs text-foreground">
                {{ describeSettingChanges(log.data.changes) }}
              </span>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>

      <div class="mt-4 flex items-center justify-end gap-2 text-sm text-muted-foreground">
        <Button size="sm" variant="outline" :disabled="page <= 1" @click="load(page - 1)"
          >Anterior</Button
        >
        <span>{{ page }} / {{ lastPage }}</span>
        <Button size="sm" variant="outline" :disabled="page >= lastPage" @click="load(page + 1)"
          >Seguinte</Button
        >
      </div>
    </CardContent>
  </Card>
</template>
