import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { analyticsApi } from '../services/api'
import { Package, Warehouse, Users, AlertTriangle, ShoppingCart, ArrowRightLeft, TrendingUp, DollarSign, XCircle } from 'lucide-react'

const StatCard = ({ label, value, icon: Icon, color, sub, prefix = '' }: any) => (
  <div className="stat-card">
    <div className="stat-label">{label}</div>
    <div className="stat-value" style={{ color: color || 'var(--text)', fontSize: '28px' }}>
      {value !== undefined && value !== null ? `${prefix}${typeof value === 'number' && !Number.isInteger(value) ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : Number(value).toLocaleString()}` : <span className="spinner" />}
    </div>
    {sub && <div className="stat-sub">{sub}</div>}
    <div className="stat-icon"><Icon size={52} /></div>
  </div>
)

export default function Dashboard() {
  const [stats, setStats] = useState<any>(null)
  const [warehouseData, setWarehouseData] = useState<any[]>([])
  const navigate = useNavigate()

  useEffect(() => {
    analyticsApi.dashboard().then(({ data }) => setStats(data)).catch(() => {})
    analyticsApi.warehouses().then(({ data }) => setWarehouseData(data)).catch(() => {})
  }, [])

  return (
    <div>
      <div className="section-header">
        <div><div className="section-eyebrow">Operations Overview</div><h1 className="section-title">Dashboard</h1></div>
        <button className="btn btn-primary" onClick={() => navigate('/inventory')}><Package size={14} />Manage Inventory</button>
      </div>
      <div className="grid-stats" style={{ marginBottom: '24px' }}>
        <StatCard label="Total Products" value={stats?.total_products} icon={Package} />
        <StatCard label="Warehouses" value={stats?.total_warehouses} icon={Warehouse} />
        <StatCard label="Suppliers" value={stats?.total_suppliers} icon={Users} />
        <StatCard label="Inventory Value" value={stats?.inventory_value} prefix="$" icon={DollarSign} color="var(--green)" />
        <StatCard label="Low Stock Items" value={stats?.low_stock_items} icon={AlertTriangle} color="var(--amber)" sub="Need reorder" />
        <StatCard label="Out of Stock" value={stats?.out_of_stock_items} icon={XCircle} color="var(--red)" />
        <StatCard label="POs This Month" value={stats?.purchase_orders_this_month} icon={ShoppingCart} color="var(--primary)" />
        <StatCard label="Pending Transfers" value={stats?.pending_transfers} icon={ArrowRightLeft} color="var(--blue)" />
        <StatCard label="Active Alerts" value={stats?.unacknowledged_alerts} icon={AlertTriangle} color={stats?.unacknowledged_alerts > 0 ? 'var(--red)' : 'var(--green)'} />
      </div>
      {warehouseData.length > 0 && (
        <div className="card" style={{ marginBottom: '20px' }}>
          <div className="card-header"><span className="card-title">Warehouse Utilization</span><button className="btn btn-ghost btn-sm" onClick={() => navigate('/warehouses')}>View all</button></div>
          <div className="card-body">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {warehouseData.map((wh: any) => (
                <div key={wh.warehouse_id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <div><span style={{ fontWeight: 600, fontSize: '13px' }}>{wh.warehouse_name}</span><span style={{ color: 'var(--text3)', fontSize: '11px', marginLeft: '8px' }}>{wh.code}</span></div>
                    <div style={{ display: 'flex', gap: '16px', fontSize: '12px' }}>
                      <span style={{ color: 'var(--text2)' }}>{Number(wh.total_items).toLocaleString()} items</span>
                      <span style={{ color: 'var(--green)', fontWeight: 600 }}>${Number(wh.inventory_value).toLocaleString()}</span>
                      <span style={{ color: 'var(--primary)', fontWeight: 700, fontFamily: 'var(--mono)' }}>{wh.utilization_pct}%</span>
                    </div>
                  </div>
                  <div className="progress-bar"><div className="progress-fill" style={{ width: `${Math.min(wh.utilization_pct, 100)}%`, background: wh.utilization_pct > 90 ? 'var(--red)' : wh.utilization_pct > 70 ? 'var(--amber)' : 'var(--primary)' }} /></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="grid-3">
        {[
          { label: 'Create Purchase Order', sub: 'Order from supplier', color: 'var(--primary)', path: '/purchase-orders', icon: ShoppingCart },
          { label: 'Stock Transfer', sub: 'Move between warehouses', color: 'var(--blue)', path: '/transfers', icon: ArrowRightLeft },
          { label: 'View Alerts', sub: `${stats?.unacknowledged_alerts || 0} unacknowledged`, color: 'var(--amber)', path: '/alerts', icon: AlertTriangle },
        ].map(item => (
          <div key={item.path} className="card" style={{ cursor: 'pointer', transition: 'box-shadow .2s' }} onClick={() => navigate(item.path)}
            onMouseEnter={e => ((e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow-md)')}
            onMouseLeave={e => ((e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow)')}>
            <div className="card-body" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: item.color + '1a', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><item.icon size={20} color={item.color} /></div>
              <div><div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '2px' }}>{item.label}</div><div style={{ color: 'var(--text3)', fontSize: '12px' }}>{item.sub}</div></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
