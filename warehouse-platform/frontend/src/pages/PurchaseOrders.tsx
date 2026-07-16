import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { purchaseOrdersApi, suppliersApi, warehousesApi, productsApi } from '../services/api'
import { useAuthStore } from '../store/auth'
import { Plus, ShoppingCart, Search, X, ChevronDown, ChevronUp, Check, Package } from 'lucide-react'

function CreatePOModal({ onClose, onDone }: any) {
  const [suppliers, setSuppliers] = useState<any[]>([])
  const [warehouses, setWarehouses] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [form, setForm] = useState({ supplier_id: '', warehouse_id: '', notes: '' })
  const [items, setItems] = useState([{ product_id: '', quantity_ordered: '', unit_price: '' }])
  const [loading, setLoading] = useState(false)
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }))

  useEffect(() => {
    suppliersApi.list({ status: 'active' }).then(({ data }) => setSuppliers(data)).catch(() => {})
    warehousesApi.list({ status: 'active' }).then(({ data }) => setWarehouses(data)).catch(() => {})
    productsApi.list({ status: 'active' }).then(({ data }) => setProducts(data)).catch(() => {})
  }, [])

  const updateItem = (idx: number, k: string, v: string) => {
    const updated = [...items]
    updated[idx] = { ...updated[idx], [k]: v }
    if (k === 'product_id') {
      const prod = products.find(p => p.id === parseInt(v))
      if (prod) updated[idx].unit_price = prod.cost_price.toString()
    }
    setItems(updated)
  }

  const total = items.reduce((sum, i) => sum + (parseFloat(i.quantity_ordered) || 0) * (parseFloat(i.unit_price) || 0), 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true)
    try {
      await purchaseOrdersApi.create({
        supplier_id: parseInt(form.supplier_id),
        warehouse_id: parseInt(form.warehouse_id),
        notes: form.notes,
        items: items.map(i => ({ product_id: parseInt(i.product_id), quantity_ordered: parseFloat(i.quantity_ordered), unit_price: parseFloat(i.unit_price) }))
      })
      toast.success('Purchase Order created')
      onDone()
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed') }
    finally { setLoading(false) }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: '640px' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Create Purchase Order</h3>
          <button className="btn btn-icon btn-ghost" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="grid-2">
              <div className="field"><label className="label">Supplier</label>
                <select className="input" value={form.supplier_id} onChange={e => set('supplier_id', e.target.value)} required>
                  <option value="">Select supplier...</option>
                  {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="field"><label className="label">Destination Warehouse</label>
                <select className="input" value={form.warehouse_id} onChange={e => set('warehouse_id', e.target.value)} required>
                  <option value="">Select warehouse...</option>
                  {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
            </div>
            <div className="field"><label className="label">Notes</label>
              <textarea className="input" value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Order notes..." rows={2} /></div>

            <div style={{ marginBottom: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <label className="label" style={{ margin: 0 }}>Order Items</label>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setItems([...items, { product_id: '', quantity_ordered: '', unit_price: '' }])}>
                  <Plus size={12} />Add Item
                </button>
              </div>
              {items.map((item, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '8px', marginBottom: '8px', alignItems: 'center' }}>
                  <select className="input" value={item.product_id} onChange={e => updateItem(idx, 'product_id', e.target.value)} required>
                    <option value="">Product...</option>
                    {products.map(p => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
                  </select>
                  <input className="input" type="number" placeholder="Qty" min="1" step="1"
                    value={item.quantity_ordered} onChange={e => updateItem(idx, 'quantity_ordered', e.target.value)} required />
                  <input className="input" type="number" placeholder="Unit Price" min="0" step="0.01"
                    value={item.unit_price} onChange={e => updateItem(idx, 'unit_price', e.target.value)} required />
                  {items.length > 1 && <button type="button" className="btn btn-danger btn-icon" onClick={() => setItems(items.filter((_, i) => i !== idx))}><X size={12} /></button>}
                </div>
              ))}
              <div style={{ textAlign: 'right', fontWeight: 700, fontSize: '14px', color: 'var(--green)', marginTop: '8px' }}>
                Total: ${total.toFixed(2)}
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading && <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />}
              Create Draft PO
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function ReceiveModal({ po, onClose, onDone }: any) {
  const [items, setItems] = useState(po.items.map((i: any) => ({ po_item_id: i.id, quantity_received: (i.quantity_ordered - i.quantity_received).toString(), notes: '' })))
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true)
    try {
      await purchaseOrdersApi.receive(po.id, {
        items: items.filter(i => parseFloat(i.quantity_received) > 0).map(i => ({ po_item_id: i.po_item_id, quantity_received: parseFloat(i.quantity_received) })),
        notes: 'Received via UI'
      })
      toast.success('Goods received & inventory updated')
      onDone()
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed') }
    finally { setLoading(false) }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Receive Goods — {po.po_number}</h3>
          <button className="btn btn-icon btn-ghost" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {po.items.map((poItem: any, idx: number) => (
              <div key={poItem.id} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginBottom: '12px', padding: '12px', background: 'var(--surface2)', borderRadius: 'var(--radius)' }}>
                <div>
                  <div style={{ fontSize: '11px', color: 'var(--text3)', marginBottom: '2px' }}>Product</div>
                  <div style={{ fontWeight: 600, fontSize: '13px' }}>{poItem.product?.name || `#${poItem.product_id}`}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: 'var(--text3)', marginBottom: '2px' }}>Ordered / Received</div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: '13px' }}>{poItem.quantity_ordered} / {poItem.quantity_received}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: 'var(--text3)', marginBottom: '2px' }}>Receiving Now</div>
                  <input className="input" type="number" min="0" step="0.01"
                    max={poItem.quantity_ordered - poItem.quantity_received}
                    value={items[idx]?.quantity_received}
                    onChange={e => { const u = [...items]; u[idx].quantity_received = e.target.value; setItems(u) }} />
                </div>
              </div>
            ))}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-success" disabled={loading}>
              {loading && <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />}
              <Check size={14} />Confirm Receipt
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function PurchaseOrders() {
  const { user } = useAuthStore()
  const [pos, setPos] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [receiveTarget, setReceiveTarget] = useState<any>(null)
  const [expanded, setExpanded] = useState<number | null>(null)

  const canProcure = ['super_admin', 'procurement_officer'].includes(user?.role || '')
  const canApprove = ['super_admin', 'warehouse_manager'].includes(user?.role || '')

  const load = () => {
    setLoading(true)
    purchaseOrdersApi.list({ status: statusFilter || undefined, search: search || undefined })
      .then(({ data }) => setPos(data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [statusFilter, search])

  const handleAction = async (action: string, id: number) => {
    try {
      if (action === 'submit') await purchaseOrdersApi.submit(id)
      else if (action === 'approve') await purchaseOrdersApi.approve(id)
      else if (action === 'cancel') { if (!confirm('Cancel this PO?')) return; await purchaseOrdersApi.cancel(id) }
      toast.success(`PO ${action}d successfully`)
      load()
    } catch (err: any) { toast.error(err.response?.data?.detail || `Failed to ${action}`) }
  }

  const statusColors: Record<string, string> = { draft: 'var(--text3)', pending_approval: 'var(--amber)', approved: 'var(--blue)', ordered: 'var(--violet)', partially_received: 'var(--amber)', completed: 'var(--green)', cancelled: 'var(--red)' }

  return (
    <div>
      <div className="section-header">
        <div><div className="section-eyebrow">Procurement</div><h1 className="section-title">Purchase Orders</h1></div>
        {canProcure && <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={14} />Create PO</button>}
      </div>

      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '200px', maxWidth: '280px' }}>
          <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input className="input" placeholder="Search PO number..." value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: '32px' }} />
        </div>
        <select className="input" style={{ width: '180px' }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Status</option>
          {['draft','pending_approval','approved','ordered','partially_received','completed','cancelled'].map(s => (
            <option key={s} value={s}>{s.replace('_', ' ')}</option>
          ))}
        </select>
      </div>

      {loading ? <div className="empty-state"><span className="spinner" /></div> :
        pos.length === 0 ? <div className="empty-state"><ShoppingCart size={32} /><p>No purchase orders</p></div> :
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {pos.map(po => (
              <div className="card" key={po.id}>
                <div style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                  onClick={() => setExpanded(expanded === po.id ? null : po.id)}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <div>
                      <span style={{ fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--primary)', fontSize: '13px' }}>{po.po_number}</span>
                      <span style={{ color: 'var(--text3)', fontSize: '12px', marginLeft: '10px' }}>Supplier #{po.supplier_id} → WH #{po.warehouse_id}</span>
                    </div>
                    <span className={`badge badge-${po.status}`}>{po.status.replace('_', ' ')}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <span style={{ fontWeight: 700, color: 'var(--green)', fontFamily: 'var(--mono)' }}>${po.total_amount.toLocaleString()}</span>
                    <span style={{ color: 'var(--text3)', fontSize: '11px' }}>{new Date(po.created_at).toLocaleDateString()}</span>
                    {expanded === po.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </div>
                </div>

                {expanded === po.id && (
                  <div style={{ borderTop: '1px solid var(--border)', padding: '16px 20px' }}>
                    <div style={{ marginBottom: '12px' }}>
                      {po.items.map((item: any) => (
                        <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: '13px' }}>
                          <span>{item.product?.name || `Product #${item.product_id}`} <span style={{ fontFamily: 'var(--mono)', fontSize: '11px', color: 'var(--text3)' }}>({item.product?.sku})</span></span>
                          <span style={{ fontFamily: 'var(--mono)', color: 'var(--text2)' }}>{item.quantity_received}/{item.quantity_ordered} × ${item.unit_price} = <strong>${item.total_price.toFixed(2)}</strong></span>
                        </div>
                      ))}
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {canProcure && po.status === 'draft' && (
                        <button className="btn btn-primary btn-sm" onClick={() => handleAction('submit', po.id)}>Submit for Approval</button>
                      )}
                      {canApprove && po.status === 'pending_approval' && (
                        <button className="btn btn-success btn-sm" onClick={() => handleAction('approve', po.id)}><Check size={12} />Approve</button>
                      )}
                      {canApprove && ['approved','ordered','partially_received'].includes(po.status) && (
                        <button className="btn btn-outline btn-sm" onClick={() => setReceiveTarget(po)}><Package size={12} />Receive Goods</button>
                      )}
                      {canProcure && !['completed','cancelled'].includes(po.status) && (
                        <button className="btn btn-danger btn-sm" onClick={() => handleAction('cancel', po.id)}>Cancel</button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
      }

      {showCreate && <CreatePOModal onClose={() => setShowCreate(false)} onDone={() => { setShowCreate(false); load() }} />}
      {receiveTarget && <ReceiveModal po={receiveTarget} onClose={() => setReceiveTarget(null)} onDone={() => { setReceiveTarget(null); load() }} />}
    </div>
  )
}
