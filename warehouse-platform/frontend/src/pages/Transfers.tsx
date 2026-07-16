import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { transfersApi, warehousesApi, productsApi, inventoryApi } from '../services/api'
import { useAuthStore } from '../store/auth'
import { Plus, ArrowRightLeft, X, Check, ChevronDown, ChevronUp } from 'lucide-react'

function CreateModal({ onClose, onDone }: any) {
  const [warehouses, setWarehouses] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [form, setForm] = useState({ source_warehouse_id: '', destination_warehouse_id: '', notes: '' })
  const [items, setItems] = useState([{ product_id: '', quantity: '' }])
  const [loading, setLoading] = useState(false)
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }))

  useEffect(() => {
    warehousesApi.list({ status: 'active' }).then(({ data }) => setWarehouses(data)).catch(() => {})
    productsApi.list({ status: 'active' }).then(({ data }) => setProducts(data)).catch(() => {})
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true)
    try {
      await transfersApi.create({
        source_warehouse_id: parseInt(form.source_warehouse_id),
        destination_warehouse_id: parseInt(form.destination_warehouse_id),
        notes: form.notes,
        items: items.map(i => ({ product_id: parseInt(i.product_id), quantity: parseFloat(i.quantity) }))
      })
      toast.success('Transfer requested')
      onDone()
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed') }
    finally { setLoading(false) }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: '580px' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Create Stock Transfer</h3>
          <button className="btn btn-icon btn-ghost" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="grid-2">
              <div className="field"><label className="label">Source Warehouse</label>
                <select className="input" value={form.source_warehouse_id} onChange={e => set('source_warehouse_id', e.target.value)} required>
                  <option value="">From...</option>
                  {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              <div className="field"><label className="label">Destination Warehouse</label>
                <select className="input" value={form.destination_warehouse_id} onChange={e => set('destination_warehouse_id', e.target.value)} required>
                  <option value="">To...</option>
                  {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
            </div>
            <div className="field"><label className="label">Notes</label>
              <textarea className="input" value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} placeholder="Reason for transfer..." /></div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <label className="label" style={{ margin: 0 }}>Items to Transfer</label>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setItems([...items, { product_id: '', quantity: '' }])}><Plus size={12} />Add Item</button>
              </div>
              {items.map((item, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: '8px', marginBottom: '8px', alignItems: 'center' }}>
                  <select className="input" value={item.product_id} onChange={e => { const u = [...items]; u[idx].product_id = e.target.value; setItems(u) }} required>
                    <option value="">Select product...</option>
                    {products.map(p => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
                  </select>
                  <input className="input" type="number" placeholder="Qty" min="0.01" step="0.01"
                    value={item.quantity} onChange={e => { const u = [...items]; u[idx].quantity = e.target.value; setItems(u) }} required />
                  {items.length > 1 && <button type="button" className="btn btn-danger btn-icon" onClick={() => setItems(items.filter((_, i) => i !== idx))}><X size={12} /></button>}
                </div>
              ))}
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading && <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />}
              Request Transfer
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Transfers() {
  const { user } = useAuthStore()
  const [transfers, setTransfers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [expanded, setExpanded] = useState<number | null>(null)

  const canManage = ['super_admin', 'warehouse_manager'].includes(user?.role || '')

  const load = () => {
    setLoading(true)
    transfersApi.list({ status: statusFilter || undefined })
      .then(({ data }) => setTransfers(data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [statusFilter])

  const handleAction = async (action: string, id: number) => {
    try {
      if (action === 'approve') await transfersApi.approve(id)
      else if (action === 'reject') await transfersApi.reject(id)
      else if (action === 'receive') await transfersApi.receive(id)
      toast.success(`Transfer ${action}d`)
      load()
    } catch (err: any) { toast.error(err.response?.data?.detail || `Failed to ${action}`) }
  }

  return (
    <div>
      <div className="section-header">
        <div><div className="section-eyebrow">Logistics</div><h1 className="section-title">Stock Transfers</h1></div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={14} />New Transfer</button>
      </div>

      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <select className="input" style={{ width: '180px' }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Status</option>
          {['requested','approved','in_transit','received','rejected'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {loading ? <div className="empty-state"><span className="spinner" /></div> :
        transfers.length === 0 ? <div className="empty-state"><ArrowRightLeft size={32} /><p>No transfers found</p></div> :
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {transfers.map(t => (
              <div className="card" key={t.id}>
                <div style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                  onClick={() => setExpanded(expanded === t.id ? null : t.id)}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--primary)', fontSize: '13px' }}>{t.transfer_number}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text2)' }}>
                      <span>WH #{t.source_warehouse_id}</span>
                      <ArrowRightLeft size={12} color="var(--primary)" />
                      <span>WH #{t.destination_warehouse_id}</span>
                    </div>
                    <span className={`badge badge-${t.status}`}>{t.status.replace('_', ' ')}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text3)' }}>{t.items?.length || 0} item(s)</span>
                    <span style={{ fontSize: '11px', color: 'var(--text3)' }}>{new Date(t.created_at).toLocaleDateString()}</span>
                    {expanded === t.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </div>
                </div>

                {expanded === t.id && (
                  <div style={{ borderTop: '1px solid var(--border)', padding: '16px 20px' }}>
                    <div style={{ marginBottom: '12px' }}>
                      {t.items?.map((item: any) => (
                        <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: '13px' }}>
                          <span>{item.product?.name || `Product #${item.product_id}`} <span style={{ fontFamily: 'var(--mono)', fontSize: '11px', color: 'var(--text3)' }}>({item.product?.sku})</span></span>
                          <span style={{ fontFamily: 'var(--mono)', fontWeight: 600 }}>{item.quantity} {item.product?.unit}</span>
                        </div>
                      ))}
                    </div>
                    {t.notes && <div style={{ fontSize: '12px', color: 'var(--text2)', marginBottom: '12px' }}>Note: {t.notes}</div>}
                    {canManage && (
                      <div style={{ display: 'flex', gap: '8px' }}>
                        {t.status === 'requested' && (<>
                          <button className="btn btn-success btn-sm" onClick={() => handleAction('approve', t.id)}><Check size={12} />Approve</button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleAction('reject', t.id)}>Reject</button>
                        </>)}
                        {t.status === 'approved' && (
                          <button className="btn btn-primary btn-sm" onClick={() => handleAction('receive', t.id)}><Check size={12} />Mark Received</button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
      }
      {showCreate && <CreateModal onClose={() => setShowCreate(false)} onDone={() => { setShowCreate(false); load() }} />}
    </div>
  )
}
