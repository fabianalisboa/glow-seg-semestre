import { useState, useCallback } from 'react'
import { useServicos, useUpsertServico, useDeleteServico } from '@/hooks/useServicos'
import { formatCurrency } from '@/lib/utils'
import Modal from '@/components/shared/Modal'
import StatusBadge from '@/components/shared/StatusBadge'
import { Plus, Search, Edit, Trash2, Scissors, Clock } from 'lucide-react'
import type { Servico } from '@/types'

type FormData = { nome: string; descricao: string; valor: string; duracao_minutos: string; status: 'ativo' | 'inativo' }
const EMPTY: FormData = { nome: '', descricao: '', valor: '', duracao_minutos: '60', status: 'ativo' }

export default function ServicosPage() {
  const { data: servicos = [], isLoading } = useServicos()
  const upsert = useUpsertServico()
  const del = useDeleteServico()

  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Servico | null>(null)
  const [form, setForm] = useState<FormData>(EMPTY)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const filtered = servicos.filter((s) => s.nome.toLowerCase().includes(search.toLowerCase()))

  const openCreate = useCallback(() => { setEditing(null); setForm(EMPTY); setModalOpen(true) }, [])
  const openEdit = useCallback((s: Servico) => {
    setEditing(s)
    setForm({ nome: s.nome, descricao: s.descricao ?? '', valor: String(s.valor), duracao_minutos: String(s.duracao_minutos), status: s.status })
    setModalOpen(true)
  }, [])

  const handleSave = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    const payload = { nome: form.nome, descricao: form.descricao || null, valor: parseFloat(form.valor), duracao_minutos: parseInt(form.duracao_minutos), status: form.status }
    await upsert.mutateAsync(editing ? { ...payload, id: editing.id } : payload as Parameters<typeof upsert.mutateAsync>[0])
    setModalOpen(false)
  }, [form, editing, upsert])

  const field = (f: keyof FormData, v: string) => setForm((p) => ({ ...p, [f]: v }))

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-serif font-semibold text-foreground">Serviços</h1>
          <p className="text-muted-foreground text-sm">{servicos.length} cadastrados</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors">
          <Plus className="w-4 h-4" /> Novo Serviço
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input type="search" placeholder="Buscar serviços..." value={search} onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 h-10 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring transition" />
      </div>

      <div className="bg-white rounded-xl border border-border overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-muted-foreground text-sm">Carregando...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Scissors className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">Nenhum serviço encontrado</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  {['Serviço', 'Duração', 'Valor', 'Status', ''].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{s.nome}</p>
                      {s.descricao && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{s.descricao}</p>}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {s.duracao_minutos} min</span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-primary">{formatCurrency(s.valor)}</td>
                    <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        <button onClick={() => openEdit(s)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"><Edit className="w-3.5 h-3.5" /></button>
                        <button onClick={() => setConfirmDelete(s.id)} className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Serviço' : 'Novo Serviço'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Nome do serviço *</label>
            <input type="text" required value={form.nome} onChange={(e) => field('nome', e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-input text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Descrição</label>
            <textarea rows={2} value={form.descricao} onChange={(e) => field('descricao', e.target.value)} placeholder="Descreva o serviço..."
              className="w-full px-3 py-2 rounded-lg border border-input text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Valor (R$) *</label>
              <input type="number" required min="0" step="0.01" value={form.valor} onChange={(e) => field('valor', e.target.value)} placeholder="0,00"
                className="w-full h-10 px-3 rounded-lg border border-input text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Duração (min) *</label>
              <input type="number" required min="1" value={form.duracao_minutos} onChange={(e) => field('duracao_minutos', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-input text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Status</label>
              <select value={form.status} onChange={(e) => field('status', e.target.value as FormData['status'])}
                className="w-full h-10 px-3 rounded-lg border border-input text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                <option value="ativo">Ativo</option>
                <option value="inativo">Inativo</option>
              </select>
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="flex-1 h-10 rounded-lg border border-input text-sm font-medium hover:bg-muted transition-colors">Cancelar</button>
            <button type="submit" disabled={upsert.isPending} className="flex-1 h-10 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60">
              {upsert.isPending ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Excluir Serviço" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Tem certeza que deseja excluir este serviço?</p>
          <div className="flex gap-3">
            <button onClick={() => setConfirmDelete(null)} className="flex-1 h-10 rounded-lg border border-input text-sm font-medium hover:bg-muted transition-colors">Cancelar</button>
            <button onClick={() => confirmDelete && del.mutate(confirmDelete)} disabled={del.isPending}
              className="flex-1 h-10 bg-destructive text-white rounded-lg text-sm font-medium hover:bg-destructive/90 transition-colors disabled:opacity-60">
              {del.isPending ? 'Excluindo...' : 'Excluir'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
