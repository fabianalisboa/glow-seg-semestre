import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/integrations/supabase/client'
import { formatDate, formatTime } from '@/lib/utils'

export interface Notificacao {
  id: string
  agendamento_id: string
  cliente_nome: string
  cliente_telefone: string | null
  servico_nome: string
  profissional_nome: string
  data_agendamento: string
  horario: string
  dataLabel: string
  horaLabel: string
  lida: boolean
  createdAt: number
}

const STORAGE_KEY = 'glow_notificacoes'

function loadStored(): Notificacao[] {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]')
  } catch {
    return []
  }
}

function saveStored(n: Notificacao[]): void {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(n))
}

export function useNotificacoes() {
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>(loadStored)

  const addNotificacao = useCallback((n: Notificacao) => {
    setNotificacoes((prev) => {
      if (prev.some((x) => x.agendamento_id === n.agendamento_id)) return prev
      const updated = [n, ...prev].slice(0, 20)
      saveStored(updated)
      return updated
    })
  }, [])

  const marcarLida = useCallback((agendamento_id: string) => {
    setNotificacoes((prev) => {
      const updated = prev.map((n) => n.agendamento_id === agendamento_id ? { ...n, lida: true } : n)
      saveStored(updated)
      return updated
    })
  }, [])

  const marcarTodasLidas = useCallback(() => {
    setNotificacoes((prev) => {
      const updated = prev.map((n) => ({ ...n, lida: true }))
      saveStored(updated)
      return updated
    })
  }, [])

  const remover = useCallback((agendamento_id: string) => {
    setNotificacoes((prev) => {
      const updated = prev.filter((n) => n.agendamento_id !== agendamento_id)
      saveStored(updated)
      return updated
    })
  }, [])

  const limparTodas = useCallback(() => {
    setNotificacoes([])
    sessionStorage.removeItem(STORAGE_KEY)
  }, [])

  useEffect(() => {
    const channel = supabase
      .channel('agendamentos-novos')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'agendamentos' },
        async (payload) => {
          const row = payload.new as {
            id: string
            cliente_id: string
            servico_id: string
            profissional_id: string
            data_agendamento: string
            horario: string
          }

          const [clienteRes, servicoRes, profissionalRes] = await Promise.all([
            supabase.from('clientes').select('nome, telefone').eq('id', row.cliente_id).single(),
            supabase.from('servicos').select('nome').eq('id', row.servico_id).single(),
            supabase.from('profissionais').select('nome').eq('id', row.profissional_id).single(),
          ])

          addNotificacao({
            id: crypto.randomUUID(),
            agendamento_id: row.id,
            cliente_nome: clienteRes.data?.nome ?? 'Cliente',
            cliente_telefone: clienteRes.data?.telefone ?? null,
            servico_nome: servicoRes.data?.nome ?? 'Serviço',
            profissional_nome: profissionalRes.data?.nome ?? 'Profissional',
            data_agendamento: row.data_agendamento,
            horario: row.horario,
            dataLabel: formatDate(row.data_agendamento),
            horaLabel: formatTime(row.horario),
            lida: false,
            createdAt: Date.now(),
          })
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [addNotificacao])

  const naoLidas = notificacoes.filter((n) => !n.lida).length

  return { notificacoes, naoLidas, marcarLida, marcarTodasLidas, remover, limparTodas }
}
