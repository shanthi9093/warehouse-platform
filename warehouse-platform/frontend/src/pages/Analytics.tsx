import { useEffect, useState } from 'react'
import { analyticsApi } from '../services/api'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts'
import { TrendingUp, Award, Package, Warehouse } from 'lucide-react'

const COLORS = ['#6366f1','#10b981','#f59e0b','#3b82f6','#ef4444','#8b5cf6','#ec4899']

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '10px 14px', fontSize: '12px', boxShadow: 'var(--shadow-md)' }}>
      {label && <div style={{ color: 'var(--text3)', marginBottom: '6px', fontWeight: 600 }}>{label}</div>}
      {payload.map((p: any, i: number) => (
        <div key={i} style={{ color: p.color, display: 'flex', gap: '8px', justifyContent: 'space-between' }}>
          <span>{p.name || p.dataKey}</span>
          <span style={{ fontWeight: 700 }}>{p.value}</span>
        </div>
      ))}
    </div>
  )
}

export default function Analytics() {
  const [dashboard, setDashboard] = useState<any>(null)
  const [inventoryData, setInventoryData] = useState<any>(null)
  const [supplierData, setSupplierData] = useState<any[]>([])
  const [warehouseData, setWarehouseData] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      analyticsApi.dashboard(),
      analyticsApi.inventory(),
      analyticsApi.suppliers(),
      analyticsApi.warehouses(),
    ]).then(([d, inv, sup, wh]) => {
      setDashboard(d.data)
      setInventoryData(inv.data)
      setSupplierData(sup.data)
      setWarehouseData(wh.data)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="empty-state" style={{ marginTop: '80px' }}><span className="spinner" style={{ width: 32, height: 32 }} /></div>

  const categoryData = inventoryData?.by_category || []
  const movedData = inventoryData?.most_moved_products?.slice(0, 8) || []
  const topSuppliers = supplierData.slice(0, 5)

  return (
    <div>
      <div className="section-header">
        <div><div className="section-eyebrow">Business Intelligence</div><h1 className="section-title">Analytics</h1></div>
      </div>

      {/* KPI Row */}
      <div className="grid-stats" style={{ marginBottom: '24px' }}>
        {[
          { label: 'Inventory Value', val: `$${(dashboard?.inventory_value || 0).toLocaleString()}`, color: 'var(--green)', icon: TrendingUp },
          { label: 'Low Stock Items', val: dashboard?.low_stock_items, color: 'var(--amber)', icon: Package },
          { label: 'Out of Stock', val: dashboard?.out_of_stock_items, color: 'var(--red)', icon: Package },
          { label: 'POs This Month', val: dashboard?.purchase_orders_this_month, color: 'var(--primary)', icon: Award },
          { label: 'Pending Transfers', val: dashboard?.pending_transfers, color: 'var(--blue)', icon: Warehouse },
        ].map(item => (
          <div className="stat-card" key={item.label}>
            <div className="stat-label">{item.label}</div>
            <div className="stat-value" style={{ color: item.color, fontSize: '22px' }}>{item.val ?? '—'}</div>
            <div className="stat-icon"><item.icon size={44} /></div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
        {/* Products by Category */}
        <div className="card">
          <div className="card-header"><span className="card-title">Products by Category</span></div>
          <div className="card-body">
            {categoryData.length === 0 ? <div className="empty-state" style={{ padding: '30px' }}><p>No category data</p></div> : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={categoryData.map((c: any) => ({ name: c.category, value: c.count }))}
                    cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={3}>
                    {categoryData.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend formatter={(v) => <span style={{ fontSize: '11px', color: 'var(--text2)' }}>{v}</span>} iconSize={8} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Warehouse Utilization */}
        <div className="card">
          <div className="card-header"><span className="card-title">Warehouse Utilization</span></div>
          <div className="card-body">
            {warehouseData.length === 0 ? <div className="empty-state" style={{ padding: '30px' }}><p>No warehouse data</p></div> : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={warehouseData} margin={{ top: 5, right: 10, bottom: 5, left: -10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="warehouse_name" tick={{ fontSize: 10, fill: 'var(--text3)' }} />
                  <YAxis tick={{ fontSize: 10, fill: 'var(--text3)' }} unit="%" />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="utilization_pct" name="Utilization %" fill="var(--primary)" radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
        {/* Most Moved Products */}
        <div className="card">
          <div className="card-header"><span className="card-title">Most Moved Products</span></div>
          <div className="card-body">
            {movedData.length === 0 ? <div className="empty-state" style={{ padding: '30px' }}><p>No movement data</p></div> : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={movedData} layout="vertical" margin={{ top: 5, right: 20, bottom: 5, left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: 'var(--text3)' }} />
                  <YAxis dataKey="product_id" type="category" tick={{ fontSize: 10, fill: 'var(--text3)' }} width={60} tickFormatter={v => `#${v}`} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="total_moved" name="Total Moved" fill="var(--green)" radius={[0,3,3,0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Supplier Performance */}
        <div className="card">
          <div className="card-header"><span className="card-title">Top Supplier Performance</span></div>
          {topSuppliers.length === 0 ? <div className="empty-state"><p>No supplier data</p></div> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Supplier</th><th>Total POs</th><th>Completed</th><th>On-Time %</th><th>Rating</th></tr></thead>
                <tbody>
                  {topSuppliers.map((s: any, i: number) => (
                    <tr key={s.supplier_id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontWeight: 700, fontSize: '11px', color: i === 0 ? 'var(--amber)' : 'var(--text3)' }}>#{i + 1}</span>
                          <span style={{ fontWeight: 600 }}>{s.supplier_name}</span>
                        </div>
                      </td>
                      <td style={{ fontFamily: 'var(--mono)' }}>{s.total_orders}</td>
                      <td style={{ fontFamily: 'var(--mono)', color: 'var(--green)' }}>{s.completed_orders}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div className="progress-bar" style={{ width: '60px' }}>
                            <div className="progress-fill" style={{ width: `${s.on_time_rate}%`, background: s.on_time_rate > 80 ? 'var(--green)' : s.on_time_rate > 50 ? 'var(--amber)' : 'var(--red)' }} />
                          </div>
                          <span style={{ fontSize: '11px', fontFamily: 'var(--mono)' }}>{s.on_time_rate}%</span>
                        </div>
                      </td>
                      <td style={{ fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--amber)' }}>{s.rating}/5</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Inventory Value by Warehouse */}
      <div className="card">
        <div className="card-header"><span className="card-title">Inventory Value by Warehouse</span></div>
        <div className="card-body">
          {warehouseData.length === 0 ? <div className="empty-state"><p>No data</p></div> : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={warehouseData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="warehouse_name" tick={{ fontSize: 11, fill: 'var(--text3)' }} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text3)' }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip content={<CustomTooltip />} formatter={(v: any) => [`$${v.toLocaleString()}`, 'Value']} />
                <Bar dataKey="inventory_value" name="Inventory Value" fill="var(--green)" radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  )
}
