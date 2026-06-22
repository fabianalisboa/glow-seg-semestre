import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import { formatCurrency, formatDate, formatTime } from '@/lib/utils'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { Users, Calendar, DollarSign, Package, TrendingUp, Clock } from 'lucide-react'
import type { Agendamento, KpiData } from '@/types'
import { format, subDays, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'

function useDashboard() {
  return useQuery<KpiData>({
    queryKey: ['dashboard-kpis'],
    queryFn: async () => {
      const today = new Date().toISOString().split('T')[0]

      const [clientes, agendamentosHoje, pagamentos, produtosCriticos] = await Promise.all([
        supabase.from('clientes').select('id', { count: 'exact', head: true }).eq('status', 'ativo'),
        supabase.from('agendamentos').select('id', { count: 'exact', head: true }).eq('data_agendamento', today).neq('status', 'cancelado'),
        supabase.from('pagamentos').select('valor').gte('data_pagamento', `${today.slice(0, 7)}-01`).eq('status', 'pago'),
        supabase.from('produtos').select('id', { count: 'exact', head: true }).lt('quantidade', 5).eq('status', 'ativo'),
      ])

      const receitaMes = (pagamentos.data ?? []).reduce((sum, p) => sum + Number(p.valor), 0)

      return {
        totalClientes: clientes.count ?? 0,
        agendamentosHoje: agendamentosHoje.count ?? 0,
        receitaMes,
        produtosCriticos: produtosCriticos.count ?? 0,
      }
    },
  })
}

function useProximosAgendamentos() {
  return useQuery<Agendamento[]>({
    queryKey: ['proximos-agendamentos'],
    queryFn: async () => {
      const today = new Date().toISOString().split('T')[0]
      const { data, error } = await supabase
        .from('agendamentos')
        .select('id, data_agendamento, horario, status, clientes(id, nome, telefone), servicos(id, nome, valor, duracao_minutos), profissionais(id, nome)')
        .gte('data_agendamento', today)
        .neq('status', 'cancelado')
        .order('data_agendamento')
        .order('horario')
        .limit(10)
      if (error) throw error
      return (data ?? []) as unknown as Agendamento[]
    },
  })
}

function useChartData() {
  return useQuery<{ dia: string; total: number }[]>({
    queryKey: ['chart-agendamentos'],
    queryFn: async () => {
      const dias = Array.from({ length: 7 }, (_, i) => {
        const d = subDays(new Date(), 6 - i)
        return format(d, 'yyyy-MM-dd')
      })
      const { data } = await supabase
        .from('agendamentos')
        .select('data_agendamento')
        .gte('data_agendamento', dias[0])
        .lte('data_agendamento', dias[6])
        .neq('status', 'cancelado')

      const counts = dias.map((d) => ({
        dia: format(parseISO(d), 'EEE', { locale: ptBR }),
        total: (data ?? []).filter((a) => a.data_agendamento === d).length,
      }))
      return counts
    },
  })
}

const STATUS_COLORS: Record<string, string> = {
  pendente: 'bg-amber-100 text-amber-700',
  confirmado: 'bg-blue-100 text-blue-700',
  concluido: 'bg-green-100 text-green-700',
  cancelado: 'bg-red-100 text-red-700',
}

const STATUS_LABELS: Record<string, string> = {
  pendente: 'Pendente',
  confirmado: 'Confirmado',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
}

export default function DashboardPage() {
  const { data: kpis, isLoading: kpiLoading } = useDashboard()
  const { data: proximos = [] } = useProximosAgendamentos()
  const { data: chartData = [] } = useChartData()

  const kpiCards = [
    { label: 'Clientes Ativos', value: kpis?.totalClientes ?? 0, icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Agendamentos Hoje', value: kpis?.agendamentosHoje ?? 0, icon: Calendar, color: 'text-primary', bg: 'bg-rose-50' },
    { label: 'Receita do Mês', value: formatCurrency(kpis?.receitaMes ?? 0), icon: DollarSign, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Estoque Crítico', value: kpis?.produtosCriticos ?? 0, icon: Package, color: 'text-amber-600', bg: 'bg-amber-50' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-semibold text-foreground">Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">Visão geral do seu negócio</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-white rounded-xl border border-border p-4 flex flex-col gap-3">
            <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center`}>
              <Icon className={`w-5 h-5 ${color}`} />
            </div>
            <div>
              <p className={`text-2xl font-serif font-bold ${kpiLoading ? 'animate-pulse bg-muted rounded w-16 h-7' : ''}`}>
                {!kpiLoading && value}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Gráfico */}
        <div className="bg-white rounded-xl border border-border p-5">
          <div className="flex items-center gap-2 mb-5">
            <TrendingUp className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Agendamentos — últimos 7 dias</h2>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0e6ea" />
              <XAxis dataKey="dia" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #f0e6ea' }}
                formatter={(v: number) => [v, 'Agendamentos']}
              />
              <Bar dataKey="total" fill="#c9748a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Próximos agendamentos */}
        <div className="bg-white rounded-xl border border-border p-5">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Próximos Agendamentos</h2>
          </div>
          {proximos.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Nenhum agendamento próximo</p>
          ) : (
            <div className="space-y-3">
              {proximos.map((a) => (
                <div key={a.id} className="flex items-center gap-3 py-2 border-b border-border/50 last:border-0">
                  <div className="text-center min-w-[44px]">
                    <p className="text-xs font-bold text-primary">{formatTime(a.horario)}</p>
                    <p className="text-[10px] text-muted-foreground">{formatDate(a.data_agendamento)}</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{a.clientes?.nome ?? '—'}</p>
                    <p className="text-xs text-muted-foreground truncate">{a.servicos?.nome ?? '—'}</p>
                  </div>
                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${STATUS_COLORS[a.status] ?? ''}`}>
                    {STATUS_LABELS[a.status] ?? a.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
