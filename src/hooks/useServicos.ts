import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import type { Servico } from '@/types'

const FIELDS = 'id, nome, descricao, valor, duracao_minutos, status, image_url, created_at'

export function useServicos() {
  return useQuery<Servico[]>({
    queryKey: ['servicos'],
    queryFn: async () => {
      const { data, error } = await supabase.from('servicos').select(FIELDS).order('nome')
      if (error) throw error
      return data ?? []
    },
  })
}

export function useUpsertServico() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (s: Partial<Servico> & { nome: string; valor: number; duracao_minutos: number }) => {
      const payload = { nome: s.nome, descricao: s.descricao ?? null, valor: s.valor, duracao_minutos: s.duracao_minutos, status: s.status ?? 'ativo', image_url: s.image_url ?? null }
      if (s.id) {
        const { error } = await supabase.from('servicos').update(payload).eq('id', s.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('servicos').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['servicos'] }),
  })
}

export function useDeleteServico() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('servicos').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['servicos'] }),
  })
}
