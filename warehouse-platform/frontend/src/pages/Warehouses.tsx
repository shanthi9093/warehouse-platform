import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { warehousesApi } from '../services/api'
import { useAuthStore } from '../store/auth'
import { Plus, Warehouse, Search, X, MapPin } from 'lucide-react'

function Modal({ onClose, onDone, editing }: any) {
  const [form, setForm] = useState(editing || { name: '', code: '', address: '', capacity: '' })
  const [loading, setLoading] = useState(false)
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }))
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true)
    try {
      const payload = { ...form, capacity: parseFloat(form.capacity) }
      if (editing) await warehousesApi.update(editing.id, payload)
      else await warehousesApi.create(payload)
      toast.success(editing ? 'Warehouse updated' : 'Warehouse created'); onDone()
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed') }
    finally { setLoading(false) }
  }
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header"><h3 className="modal-title">{editing ? 'Edit Warehouse' : 'Create Warehouse'}</h3><button className="btn btn-icon btn-ghost" onClick={onClose}><X size={16} /></button></div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="grid-2">
              <div className="field"><label className="label">Name</label><input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Main Warehouse" required /></div>
              <div className="field"><label className="label">Code</label><input className="input" value={form.code} onChange={e => set('code', e.target.value)} placeholder="WH-001" required /></div>
            </div>
            <div className="field"><label className="label">Address</label><input className="input" value={form.address} onChange={e => set('address', e.target.value)} placeholder="123 Industrial Ave" required /></div>
            <div className="field"><label className="label">Capacity (units)</label><input className="input" type="number" value={form.capacity} onChange={e => set('capacity', e.target.value)} placeholder="5000" required /></div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading && <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />}{editing ? 'Save Changes' : 'Create Warehouse'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Warehouses() {
  const { user } = useAuthStore()
  const [warehouses, setWarehouses] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const isAdmin = user?.role === 'super_admin'
  const load = () => { setLoading(true); warehousesApi.list({ search: search || undefined }).then(({ data }) => setWarehouses(data)).catch(() => {}).finally(() => setLoading(false)) }
  useEffect(() => { load() }, [search])

  return (
    <div>
      <div className="section-header">
        <div><div className="section-eyebrow">Facilities</div><h1 className="section-title">Warehouses</h1></div>
        {isAdmin && <button className="btn btn-primary" onClick={() => { setEditing(null); setShowModal(true) }}><Plus size={14} />Add Warehouse</button>}
      </div>
      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <div style={{ position: 'relative', flex: 1, maxWidth: '300px' }}>
          <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input className="input" placeholder="Search warehouses..." value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: '32px' }} />
        </div>
      </div>
      {loading ? <div className="empty-state"><span className="spinner" /></div> :
        warehouses.length === 0 ? <div className="empty-state"><Warehouse size={32} /><p>No warehouses yet</p></div> :
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '14px' }}>
            {warehouses.map(wh => (
              <div className="card" key={wh.id}>
                <div className="card-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ width: '40px', height: '40px', background: 'var(--primary-light)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Warehouse size={18} color="var(--primary)" /></div>
                      <div><div style={{ fontWeight: 700, fontSize: '14px' }}>{wh.name}</div><div style={{ fontFamily: 'var(--mono)', fontSize: '11px', color: 'var(--text3)' }}>{wh.code}</div></div>
                    </div>
                    <span className={`badge badge-${wh.status}`}>{wh.status}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text2)', marginBottom: '14px' }}><MapPin size={12} />{wh.address}</div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontSize: '11px', color: 'var(--text3)' }}>Capacity</span>
                      <span style={{ fontSize: '11px', fontFamily: 'var(--mono)', fontWeight: 600 }}>{wh.current_utilization} / {wh.capacity}</span>
                    </div>
                    <div className="progress-bar"><div className="progress-fill" style={{ width: `${Math.min((wh.current_utilization / wh.capacity) * 100, 100)}%` }} /></div>
                  </div>
                  {isAdmin && (
                    <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border)', display: 'flex', gap: '8px' }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => { setEditing(wh); setShowModal(true) }}>Edit</button>
                      <button className="btn btn-danger btn-sm" onClick={async () => { if (confirm('Disable warehouse?')) { await warehousesApi.delete(wh.id); load() } }}>Disable</button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
      }
      {showModal && <Modal onClose={() => setShowModal(false)} onDone={() => { setShowModal(false); load() }} editing={editing} />}
    </div>
  )
}
