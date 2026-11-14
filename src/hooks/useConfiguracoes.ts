import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'

export interface Configuracoes {
  id: string
  nome_clinica: string
  logo_url: string | null
  whatsapp: string | null
  telefone: string | null
  email: string | null
  endereco: string | null
  cidade: string | null
  instagram: string | null
  facebook: string | null
  tiktok: string | null
  horario_funcionamento: string | null
  sobre: string | null
}

export const SINGLETON_ID = '00000000-0000-0000-0000-000000000001'
const FIELDS = 'id, nome_clinica, logo_url, whatsapp, telefone, email, endereco, cidade, instagram, facebook, tiktok, horario_funcionamento, sobre'

export function useConfiguracoes() {
  return useQuery<Configuracoes>({
    queryKey: ['configuracoes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('configuracoes')
        .select(FIELDS)
        .eq('id', SINGLETON_ID)
        .single()
      if (error) throw error
      return data as Configuracoes
    },
  })
}

export function useSaveConfiguracoes() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (config: Partial<Omit<Configuracoes, 'id'>>) => {
      const { error } = await supabase
        .from('configuracoes')
        .update({ ...config, updated_at: new Date().toISOString() } as Record<string, unknown>)
        .eq('id', SINGLETON_ID)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['configuracoes'] }),
  })
}

export async function uploadLogoUrl(file: File): Promise<string> {
  const ext = file.name.split('.').pop()
  const path = `logo.${ext}`
  const { error } = await supabase.storage
    .from('glow-assets')
    .upload(path, file, { upsert: true })
  if (error) throw error
  const { data } = supabase.storage.from('glow-assets').getPublicUrl(path)
  return data.publicUrl
}
