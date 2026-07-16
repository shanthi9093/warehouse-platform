import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { inventoryApi, productsApi, warehousesApi } from '../services/api'
import { Package, Search, Plus, ArrowUp, ArrowDown, Settings, X, History } from 'lucide-react'

function StockModal({ type, onClose, onDone }: any) {
  const [products, setProducts] = useState<any[]>([])
  const [warehouses, setWarehouses] = useState<any[]>([])
  const [form, setForm] = useState({ product_id: '', warehouse_id: '', quantity: '', new_quantity: '', notes: '' })
  const [loading, setLoading] = useState(false)
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }))

  useEffect(() => {
    productsApi.list({ status: 'active' }).then(({ data }) => setProducts(data)).catch(() => {})
    warehousesApi.list({ status: 'active' }).then(({ data }) => setWarehouses(data)).catch(() => {})
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true)
    try {
      const payload: any = { product_id: parseInt(form.product_id), warehouse_id: parseInt(form.warehouse_id), notes: form.notes }
      if (type === 'adjust') payload.new_quantity = parseFloat(form.new_quantity)
      else payload.quantity = parseFloat(form.quantity)

      if (type === 'in') await inventoryApi.stockIn(payload)
      else if (type === 'out') await inventoryApi.stockOut(payload)
      else await inventoryApi.adjust(payload)

      toast.success({ in: 'Stock added', out: 'Stock removed', adjust: 'Inventory adjusted' }[type as string] || 'Done')
      onDone()
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Operation failed') }
    finally { setLoading(false) }
  }

  const titles = { in: 'Stock In', out: 'Stock Out', adjust: 'Adjust Inventory' }
  const colors = { in: 'var(--green)', out: 'var(--red)', adjust: 'var(--primary)' }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title" style={{ color: colors[type as keyof typeof colors] }}>{titles[type as keyof typeof titles]}</h3>
          <button className="btn btn-icon btn-ghost" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="field"><label className="label">Product</label>
              <select className="input" value={form.product_id} onChange={e => set('product_id', e.target.value)} required>
                <option value="">Select product...</option>
                {products.map(p => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
              </select>
            </div>
            <div className="field"><label className="label">Warehouse</label>
              <select className="input" value={form.warehouse_id} onChange={e => set('warehouse_id', e.target.value)} required>
                <option value="">Select warehouse...</option>
                {warehouses.map(w => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
              </select>
            </div>
            <div className="field">
              <label className="label">{type === 'adjust' ? 'New Quantity' : 'Quantity'}</label>
              <input className="input" type="number" step="0.01" min="0"
                value={type === 'adjust' ? form.new_quantity : form.quantity}
                onChange={e => set(type === 'adjust' ? 'new_quantity' : 'quantity', e.target.value)}
                placeholder={type === 'adjust' ? 'Set exact quantity...' : 'Enter quantity...'} required />
            </div>
            <div className="field"><label className="label">Notes</label>
              <textarea className="input" value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Reason / reference..." rows={2} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}
              style={{ background: colors[type as keyof typeof colors] }}>
              {loading && <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />}
              Confirm {titles[type as keyof typeof titles]}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Inventory() {
  const [inventory, setInventory] = useState<any[]>([])
  const [history, setHistory] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [warehouseFilter, setWarehouseFilter] = useState('')
  const [warehouses, setWarehouses] = useState<any[]>([])
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [modal, setModal] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)

  const load = () => {
    setLoading(true)
    inventoryApi.list({ warehouse_id: warehouseFilter || undefined, low_stock_only: lowStockOnly || undefined })
      .then(({ data }) => setInventory(data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }
  const loadHistory = () => {
    inventoryApi.history({ limit: 50 }).then(({ data }) => setHistory(data)).catch(() => {})
  }

  useEffect(() => { load() }, [warehouseFilter, lowStockOnly])
  useEffect(() => { warehousesApi.list().then(({ data }) => setWarehouses(data)).catch(() => {}) }, [])

  const movementColors: Record<string, string> = {
    stock_in: 'var(--green)', stock_out: 'var(--red)',
    adjustment: 'var(--primary)', transfer_in: 'var(--blue)',
    transfer_out: 'var(--amber)', goods_receipt: 'var(--green)',
  }

  return (
    <div>
      <div className="section-header">
        <div><div className="section-eyebrow">Stock Management</div><h1 className="section-title">Inventory</h1></div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn btn-ghost" onClick={() => { setShowHistory(!showHistory); if (!showHistory) loadHistory() }}>
            <History size={14} />{showHistory ? 'Show Inventory' : 'View History'}
          </button>
          <button className="btn btn-success" onClick={() => setModal('in')}><ArrowUp size={14} />Stock In</button>
          <button className="btn btn-danger" onClick={() => setModal('out')}><ArrowDown size={14} />Stock Out</button>
          <button className="btn btn-outline" onClick={() => setModal('adjust')}><Settings size={14} />Adjust</button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <select className="input" style={{ width: '200px' }} value={warehouseFilter} onChange={e => setWarehouseFilter(e.target.value)}>
          <option value="">All Warehouses</option>
          {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer', color: 'var(--text2)' }}>
          <input type="checkbox" checked={lowStockOnly} onChange={e => setLowStockOnly(e.target.checked)} />
          Low stock only
        </label>
      </div>

      {!showHistory ? (
        loading ? <div className="empty-state"><span className="spinner" /></div> :
          inventory.length === 0 ? <div className="empty-state"><Package size={32} /><p>No inventory records</p></div> :
            <div className="card table-wrap">
              <table>
                <thead>
                  <tr><th>Product</th><th>SKU</th><th>Warehouse</th><th>Available</th><th>Reserved</th><th>Damaged</th><th>Reorder Level</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {inventory.map(item => {
                    const isLow = item.product && item.available_quantity <= item.product.reorder_level
                    const isOut = item.available_quantity <= 0
                    return (
                      <tr key={item.id} style={{ background: isOut ? '#fef2f2' : isLow ? '#fffbeb' : undefined }}>
                        <td><div style={{ fontWeight: 600 }}>{item.product?.name || `Product #${item.product_id}`}</div></td>
                        <td><span style={{ fontFamily: 'var(--mono)', fontSize: '11px', color: 'var(--primary)' }}>{item.product?.sku || '—'}</span></td>
                        <td style={{ color: 'var(--text2)' }}>{item.warehouse?.name || `WH #${item.warehouse_id}`}</td>
                        <td>
                          <span style={{ fontFamily: 'var(--mono)', fontWeight: 700, color: isOut ? 'var(--red)' : isLow ? 'var(--amber)' : 'var(--green)', fontSize: '14px' }}>
                            {item.available_quantity.toLocaleString()}
                          </span>
                          <span style={{ color: 'var(--text3)', fontSize: '11px', marginLeft: '4px' }}>{item.product?.unit}</span>
                        </td>
                        <td><span style={{ fontFamily: 'var(--mono)', color: 'var(--text2)' }}>{item.reserved_quantity}</span></td>
                        <td><span style={{ fontFamily: 'var(--mono)', color: item.damaged_quantity > 0 ? 'var(--red)' : 'var(--text3)' }}>{item.damaged_quantity}</span></td>
                        <td><span style={{ fontFamily: 'var(--mono)', fontSize: '12px' }}>{item.product?.reorder_level ?? '—'}</span></td>
                        <td>
                          {isOut ? <span className="badge badge-out_of_stock">Out of Stock</span> :
                            isLow ? <span className="badge badge-low_stock">Low Stock</span> :
                              <span className="badge badge-active">In Stock</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
      ) : (
        <div className="card table-wrap">
          <div className="card-header"><span className="card-title">Stock Movement History</span></div>
          <table>
            <thead>
              <tr><th>Type</th><th>Product</th><th>Warehouse</th><th>Quantity</th><th>Notes</th><th>Date</th></tr>
            </thead>
            <tbody>
              {history.map(h => (
                <tr key={h.id}>
                  <td>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: '11px', fontWeight: 600, color: movementColors[h.movement_type] || 'var(--text2)', textTransform: 'uppercase' }}>
                      {h.movement_type.replace('_', ' ')}
                    </span>
                  </td>
                  <td style={{ color: 'var(--text2)' }}>{`Product #${h.product_id}`}</td>
                  <td style={{ color: 'var(--text2)' }}>{`WH #${h.warehouse_id}`}</td>
                  <td>
                    <span style={{ fontFamily: 'var(--mono)', fontWeight: 700, color: h.quantity >= 0 ? 'var(--green)' : 'var(--red)' }}>
                      {h.quantity > 0 ? '+' : ''}{h.quantity}
                    </span>
                  </td>
                  <td style={{ color: 'var(--text3)', fontSize: '12px' }}>{h.notes || '—'}</td>
                  <td style={{ color: 'var(--text3)', fontSize: '11px', fontFamily: 'var(--mono)' }}>
                    {new Date(h.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && <StockModal type={modal} onClose={() => setModal(null)} onDone={() => { setModal(null); load() }} />}
    </div>
  )
}
