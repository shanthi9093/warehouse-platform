import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { productsApi } from '../services/api'
import { useAuthStore } from '../store/auth'
import { Plus, Package, Search, X, Tag } from 'lucide-react'

function Modal({ onClose, onDone, editing }: any) {
  const [form, setForm] = useState(editing || {
    sku: '', name: '', category: '', brand: '', unit: 'pcs',
    cost_price: '', selling_price: '', reorder_level: '10', description: ''
  })
  const [loading, setLoading] = useState(false)
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true)
    try {
      const payload = { ...form, cost_price: parseFloat(form.cost_price), selling_price: parseFloat(form.selling_price), reorder_level: parseFloat(form.reorder_level) }
      if (editing) await productsApi.update(editing.id, payload)
      else await productsApi.create(payload)
      toast.success(editing ? 'Product updated' : 'Product created')
      onDone()
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed') }
    finally { setLoading(false) }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: '580px' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">{editing ? 'Edit Product' : 'Add Product'}</h3>
          <button className="btn btn-icon btn-ghost" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="grid-2">
              <div className="field"><label className="label">SKU</label>
                <input className="input" value={form.sku} onChange={e => set('sku', e.target.value)} placeholder="PROD-001" required disabled={!!editing} /></div>
              <div className="field"><label className="label">Product Name</label>
                <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Industrial Bolt M8" required /></div>
            </div>
            <div className="grid-2">
              <div className="field"><label className="label">Category</label>
                <input className="input" value={form.category} onChange={e => set('category', e.target.value)} placeholder="Hardware" /></div>
              <div className="field"><label className="label">Brand</label>
                <input className="input" value={form.brand} onChange={e => set('brand', e.target.value)} placeholder="BoltCo" /></div>
            </div>
            <div className="grid-3">
              <div className="field"><label className="label">Unit</label>
                <select className="input" value={form.unit} onChange={e => set('unit', e.target.value)}>
                  {['pcs', 'kg', 'liters', 'meters', 'boxes', 'pallets'].map(u => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              <div className="field"><label className="label">Cost Price ($)</label>
                <input className="input" type="number" step="0.01" value={form.cost_price} onChange={e => set('cost_price', e.target.value)} placeholder="10.00" required /></div>
              <div className="field"><label className="label">Selling Price ($)</label>
                <input className="input" type="number" step="0.01" value={form.selling_price} onChange={e => set('selling_price', e.target.value)} placeholder="25.00" required /></div>
            </div>
            <div className="field"><label className="label">Reorder Level</label>
              <input className="input" type="number" step="1" value={form.reorder_level} onChange={e => set('reorder_level', e.target.value)} placeholder="10" /></div>
            <div className="field"><label className="label">Description</label>
              <textarea className="input" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Product description..." rows={2} /></div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading && <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />}
              {editing ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Products() {
  const { user } = useAuthStore()
  const [products, setProducts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<any>(null)

  const canManage = ['super_admin', 'warehouse_manager'].includes(user?.role || '')

  const load = () => {
    setLoading(true)
    productsApi.list({ search: search || undefined, category: categoryFilter || undefined })
      .then(({ data }) => setProducts(data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [search, categoryFilter])

  const categories = [...new Set(products.map(p => p.category).filter(Boolean))]

  return (
    <div>
      <div className="section-header">
        <div><div className="section-eyebrow">Catalogue</div><h1 className="section-title">Products</h1></div>
        {canManage && <button className="btn btn-primary" onClick={() => { setEditing(null); setShowModal(true) }}><Plus size={14} />Add Product</button>}
      </div>

      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '200px', maxWidth: '300px' }}>
          <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input className="input" placeholder="Search SKU, name, brand..." value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: '32px' }} />
        </div>
        <select className="input" style={{ width: '160px' }} value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
          <option value="">All Categories</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {loading ? <div className="empty-state"><span className="spinner" /></div> :
        products.length === 0 ? <div className="empty-state"><Package size={32} /><p>No products found</p></div> :
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th><th>Name</th><th>Category</th><th>Brand</th>
                  <th>Unit</th><th>Cost</th><th>Selling</th><th>Reorder Lvl</th>
                  <th>Barcode</th><th>Status</th>
                  {canManage && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {products.map(p => (
                  <tr key={p.id}>
                    <td><span style={{ fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--primary)', fontWeight: 600 }}>{p.sku}</span></td>
                    <td><div style={{ fontWeight: 600 }}>{p.name}</div>{p.description && <div style={{ fontSize: '11px', color: 'var(--text3)' }}>{p.description.slice(0, 40)}...</div>}</td>
                    <td>{p.category ? <span className="tag"><Tag size={10} />{p.category}</span> : '—'}</td>
                    <td style={{ color: 'var(--text2)' }}>{p.brand || '—'}</td>
                    <td><span className="tag">{p.unit}</span></td>
                    <td><span style={{ fontFamily: 'var(--mono)', fontSize: '12px' }}>${p.cost_price.toFixed(2)}</span></td>
                    <td><span style={{ fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--green)', fontWeight: 600 }}>${p.selling_price.toFixed(2)}</span></td>
                    <td><span style={{ fontFamily: 'var(--mono)', fontSize: '12px' }}>{p.reorder_level}</span></td>
                    <td><span style={{ fontFamily: 'var(--mono)', fontSize: '10px', color: 'var(--text3)' }}>{p.barcode || '—'}</span></td>
                    <td><span className={`badge badge-${p.status}`}>{p.status}</span></td>
                    {canManage && (
                      <td>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button className="btn btn-ghost btn-sm" onClick={() => { setEditing(p); setShowModal(true) }}>Edit</button>
                          <button className="btn btn-danger btn-sm" onClick={async () => { if (confirm('Archive product?')) { await productsApi.delete(p.id); load() } }}>Archive</button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
      }
      {showModal && <Modal onClose={() => setShowModal(false)} onDone={() => { setShowModal(false); load() }} editing={editing} />}
    </div>
  )
}
