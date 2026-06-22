import { useState } from 'react'
import { useAgendamentos, useUpdateAgendamentoStatus, useDeleteAgendamento } from '@/hooks/useAgendamentos'
import { formatDate, formatTime, formatCurrency } from '@/lib/utils'
import Modal from '@/components/shared/Modal'
import { Calendar, Search, Trash2, ChevronDown } from 'lucide-react'
import type { Agendamento } from '@/types'

const STATUS_OPTIONS: Agendamento['status'][] = ['pendente', 'confirmado', 'concluido', 'cancelado']
const STATUS_LABELS: Record<string, string> = {
  pendente: 'Pendente', confirmado: 'Confirmado', concluido: 'Concluído', cancelado: 'Cancelado'
}

export default function AgendamentosPage() {
  const { data: agendamentos = [], isLoading } = useAgendamentos()
  const updateStatus = useUpdateAgendamentoStatus()
  const del = useDeleteAgendamento()

  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('todos')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const filtered = agendamentos.filter((a) => {
    const matchSearch = (a.clientes?.nome ?? '').toLowerCase().includes(search.toLowerCase()) ||
      (a.servicos?.nome ?? '').toLowerCase().includes(search.toLowerCase())
    const matchStatus = filterStatus === 'todos' || a.status === filterStatus
    return matchSearch && matchStatus
  })

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-serif font-semibold text-foreground">Agendamentos</h1>
        <p className="text-muted-foreground text-sm">{agendamentos.length} no total</p>
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input type="search" placeholder="Buscar por cliente ou serviço..." value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 h-10 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring transition" />
        </div>
        <div className="relative">
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
            className="h-10 pl-3 pr-8 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring appearance-none cursor-pointer min-w-[140px]">
            <option value="todos">Todos os status</option>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-border overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-muted-foreground text-sm">Carregando...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Calendar className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">Nenhum agendamento encontrado</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  {['Data / Hora', 'Cliente', 'Serviço', 'Profissional', 'Valor', 'Status', ''].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground text-xs">{formatDate(a.data_agendamento)}</p>
                      <p className="text-muted-foreground text-xs">{formatTime(a.horario)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{a.clientes?.nome ?? '—'}</p>
                      {a.clientes?.telefone && <p className="text-xs text-muted-foreground">{a.clientes.telefone}</p>}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{a.servicos?.nome ?? '—'}</td>
                    <td className="px-4 py-3 text-muted-foreground">{a.profissionais?.nome ?? '—'}</td>
                    <td className="px-4 py-3 font-semibold text-primary text-xs">
                      {a.servicos?.valor ? formatCurrency(a.servicos.valor) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={a.status}
                        onChange={(e) => updateStatus.mutate({ id: a.id, status: e.target.value as Agendamento['status'] })}
                        className="text-xs rounded-md border border-input px-2 py-1 focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer bg-background"
                      >
                        {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => setConfirmDelete(a.id)} className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Excluir Agendamento" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Tem certeza que deseja excluir este agendamento?</p>
          <div className="flex gap-3">
            <button onClick={() => setConfirmDelete(null)} className="flex-1 h-10 rounded-lg border border-input text-sm font-medium hover:bg-muted transition-colors">Cancelar</button>
            <button onClick={() => { if (confirmDelete) del.mutate(confirmDelete); setConfirmDelete(null) }} disabled={del.isPending}
              className="flex-1 h-10 bg-destructive text-white rounded-lg text-sm font-medium hover:bg-destructive/90 transition-colors disabled:opacity-60">
              Excluir
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
