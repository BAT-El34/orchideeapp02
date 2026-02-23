import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { TrendingUp, Package, FileText, ShoppingCart } from 'lucide-react'
import { formatFCFA, formatDate } from '@/lib/utils'

export default async function ManagerDashboard() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('users').select('entity_id, full_name').eq('id', user.id).single()
  if (!profile?.entity_id) redirect('/login')

  const today = new Date().toISOString().split('T')[0]
  const [{ data: invoices }, { data: stock }, { data: orders }] = await Promise.all([
    supabase.from('invoices').select('total_sell, status').eq('entity_id', profile.entity_id).eq('date', today),
    supabase.from('stock').select('quantity, min_threshold, products(name)').eq('entity_id', profile.entity_id),
    supabase.from('orders').select('id', { count: 'exact' }).eq('entity_id', profile.entity_id).eq('status', 'pending_validation'),
  ])

  const totalSales = invoices?.filter((i) => i.status === 'validated').reduce((s, i) => s + i.total_sell, 0) ?? 0
  const lowStock = stock?.filter((s) => s.quantity <= s.min_threshold) ?? []

  const stats = [
    { label: 'Ventes du jour', value: formatFCFA(totalSales), icon: TrendingUp, color: 'text-violet-600', bg: 'bg-violet-50' },
    { label: 'Factures', value: (invoices?.length ?? 0).toString(), icon: FileText, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Ruptures stock', value: lowStock.length.toString(), icon: Package, color: lowStock.length > 0 ? 'text-red-600' : 'text-green-600', bg: lowStock.length > 0 ? 'bg-red-50' : 'bg-green-50' },
    { label: 'Commandes en attente', value: (orders.count ?? 0).toString(), icon: ShoppingCart, color: 'text-amber-600', bg: 'bg-amber-50' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-gray-900">Tableau de bord</h1>
        <p className="mt-0.5 text-sm text-gray-500">{formatDate(new Date().toISOString())} — {profile.full_name}</p>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon
          return (
            <div key={s.label} className="rounded-sm border border-gray-200 bg-white p-4 shadow-sm">
              <div className={`mb-3 inline-flex h-8 w-8 items-center justify-center rounded-sm ${s.bg}`}>
                <Icon className={`h-4 w-4 ${s.color}`} />
              </div>
              <div className="text-lg font-bold text-gray-900">{s.value}</div>
              <div className="mt-0.5 text-xs text-gray-500">{s.label}</div>
            </div>
          )
        })}
      </div>
      {lowStock.length > 0 && (
        <div className="rounded-sm border border-red-200 bg-red-50 p-4">
          <h2 className="mb-3 text-sm font-semibold text-red-800">Produits en rupture ou sous seuil</h2>
          <div className="space-y-1">
            {lowStock.slice(0, 8).map((s) => (
              <div key={s.id} className="flex items-center justify-between text-sm">
                <span className="text-red-700">{(s as any).products?.name}</span>
                <span className="font-medium text-red-800">{s.quantity} / {s.min_threshold} min</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
