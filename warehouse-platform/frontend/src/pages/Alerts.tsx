import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { alertsApi } from '../services/api'
import { AlertTriangle, Check, Bell, XCircle, TrendingUp } from 'lucide-react'

const alertIcons: Record<string, any> = {
  low_stock: AlertTriangle, out_of_stock: XCircle,
  overstock: TrendingUp, expired: Bell,
}
const alertColors: Record<string, string> = {
  low_stock: 'var(--amber)', out_of_stock: 'var(--red)',
  overstock: 'var(--violet)', expired: 'var(--blue)',
}

export default function Alerts() {
  const [alerts, setAlerts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [typeFilter, setTypeFilter] = useState('')
  const [acknowledgedFilter, setAcknowledgedFilter] = useState('false')

  const load = () => {
    setLoading(true)
    alertsApi.list({
      alert_type: typeFilter || undefined,
      acknowledged: acknowledgedFilter === '' ? undefined : acknowledgedFilter === 'true',
    })
      .then(({ data }) => setAlerts(data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [typeFilter, acknowledgedFilter])

  const handleAcknowledge = async (id: number) => {
    try {
      await alertsApi.acknowledge(id)
      toast.success('Alert acknowledged')
      load()
    } catch { toast.error('Failed') }
  }

  const handleAcknowledgeAll = async () => {
    const unacked = alerts.filter(a => !a.is_acknowledged)
    if (!unacked.length) return
    await Promise.all(unacked.map(a => alertsApi.acknowledge(a.id)))
    toast.success(`${unacked.length} alerts acknowledged`)
    load()
  }

  const counts = {
    total: alerts.length,
    low_stock: alerts.filter(a => a.alert_type === 'low_stock').length,
    out_of_stock: alerts.filter(a => a.alert_type === 'out_of_stock').length,
    unacked: alerts.filter(a => !a.is_acknowledged).length,
  }

  return (
    <div>
      <div className="section-header">
        <div><div className="section-eyebrow">Monitoring</div><h1 className="section-title">Stock Alerts</h1></div>
        {counts.unacked > 0 && (
          <button className="btn btn-outline" onClick={handleAcknowledgeAll}>
            <Check size={14} />Acknowledge All ({counts.unacked})
          </button>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid-stats" style={{ marginBottom: '24px' }}>
        {[
          { label: 'Total Alerts', value: counts.total, color: 'var(--text)', icon: Bell },
          { label: 'Low Stock', value: counts.low_stock, color: 'var(--amber)', icon: AlertTriangle },
          { label: 'Out of Stock', value: counts.out_of_stock, color: 'var(--red)', icon: XCircle },
          { label: 'Unacknowledged', value: counts.unacked, color: counts.unacked > 0 ? 'var(--red)' : 'var(--green)', icon: Bell },
        ].map(item => (
          <div className="stat-card" key={item.label}>
            <div className="stat-label">{item.label}</div>
            <div className="stat-value" style={{ color: item.color, fontSize: '28px' }}>{item.value}</div>
            <div className="stat-icon"><item.icon size={44} /></div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <select className="input" style={{ width: '160px' }} value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
          <option value="">All Types</option>
          <option value="low_stock">Low Stock</option>
          <option value="out_of_stock">Out of Stock</option>
          <option value="overstock">Overstock</option>
          <option value="expired">Expired</option>
        </select>
        <select className="input" style={{ width: '180px' }} value={acknowledgedFilter} onChange={e => setAcknowledgedFilter(e.target.value)}>
          <option value="false">Unacknowledged</option>
          <option value="true">Acknowledged</option>
          <option value="">All</option>
        </select>
      </div>

      {loading ? <div className="empty-state"><span className="spinner" /></div> :
        alerts.length === 0 ? (
          <div className="empty-state">
            <Check size={36} style={{ color: 'var(--green)', opacity: 1 }} />
            <p style={{ color: 'var(--green)', fontWeight: 600 }}>All clear — no alerts!</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {alerts.map(alert => {
              const Icon = alertIcons[alert.alert_type] || Bell
              const color = alertColors[alert.alert_type] || 'var(--text2)'
              return (
                <div key={alert.id} className={`alert-item alert-item-${alert.alert_type}`}
                  style={{ opacity: alert.is_acknowledged ? 0.5 : 1 }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: color + '22', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon size={16} color={color} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <span className={`badge badge-${alert.alert_type}`} style={{ marginBottom: '4px', display: 'inline-flex' }}>
                          {alert.alert_type.replace('_', ' ')}
                        </span>
                        <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text)', marginTop: '2px' }}>{alert.message}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0, marginLeft: '12px' }}>
                        <span style={{ fontSize: '11px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
                          {new Date(alert.created_at).toLocaleString()}
                        </span>
                        {!alert.is_acknowledged && (
                          <button className="btn btn-ghost btn-sm" onClick={() => handleAcknowledge(alert.id)}>
                            <Check size={12} />Acknowledge
                          </button>
                        )}
                        {alert.is_acknowledged && (
                          <span style={{ fontSize: '11px', color: 'var(--green)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Check size={11} />Done
                          </span>
                        )}
                      </div>
                    </div>
                    {alert.current_quantity !== null && (
                      <div style={{ marginTop: '4px', fontSize: '12px', color: 'var(--text3)' }}>
                        Current quantity: <span style={{ fontFamily: 'var(--mono)', fontWeight: 600, color }}>{alert.current_quantity}</span>
                        {alert.product && <span> {alert.product.unit} — Reorder at {alert.product.reorder_level}</span>}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )
      }
    </div>
  )
}
