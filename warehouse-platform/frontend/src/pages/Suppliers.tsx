import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { suppliersApi } from '../services/api'
import { useAuthStore } from '../store/auth'
import { Plus, Users, Search, X, Mail, Phone, Star } from 'lucide-react'

function Modal({ onClose, onDone, editing }: any) {
  const [form, setForm] = useState(editing || { name: '', contact_person: '', email: '', phone: '', gst_number: '', address: '' })
  const [loading, setLoading] = useState(false)
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true)
    try {
      if (editing) await suppliersApi.update(editing.id, form)
      else await suppliersApi.create(form)
      toast.success(editing ? 'Supplier updated' : 'Supplier added')
      onDone()
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed') }
    finally { setLoading(false) }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">{editing ? 'Edit Supplier' : 'Add Supplier'}</h3>
          <button className="btn btn-icon btn-ghost" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="grid-2">
              <div className="field"><label className="label">Supplier Name</label>
                <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Acme Supplies Co." required /></div>
              <div className="field"><label className="label">Contact Person</label>
                <input className="input" value={form.contact_person} onChange={e => set('contact_person', e.target.value)} placeholder="John Smith" required /></div>
            </div>
            <div className="grid-2">
              <div className="field"><label className="label">Email</label>
                <input className="input" type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="contact@supplier.com" required /></div>
              <div className="field"><label className="label">Phone</label>
                <input className="input" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+1-555-0100" required /></div>
            </div>
            <div className="grid-2">
              <div className="field"><label className="label">GST Number</label>
                <input className="input" value={form.gst_number} onChange={e => set('gst_number', e.target.value)} placeholder="GST123456789" /></div>
              <div className="field"><label className="label">Address</label>
                <input className="input" value={form.address} onChange={e => set('address', e.target.value)} placeholder="123 Supplier St" /></div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading && <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />}
              {editing ? 'Save Changes' : 'Add Supplier'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function StarRating({ rating }: { rating: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
      {[1, 2, 3, 4, 5].map(i => (
        <Star key={i} size={12} fill={i <= Math.round(rating) ? 'var(--amber)' : 'none'} color={i <= Math.round(rating) ? 'var(--amber)' : 'var(--border2)'} />
      ))}
      <span style={{ fontSize: '11px', color: 'var(--text3)', marginLeft: '4px' }}>{rating.toFixed(1)}</span>
    </div>
  )
}

export default function Suppliers() {
  const { user } = useAuthStore()
  const [suppliers, setSuppliers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<any>(null)

  const canManage = ['super_admin', 'procurement_officer'].includes(user?.role || '')

  const load = () => {
    setLoading(true)
    suppliersApi.list({ search: search || undefined })
      .then(({ data }) => setSuppliers(data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [search])

  const handleSuspend = async (id: number) => {
    if (!confirm('Suspend this supplier?')) return
    try { await suppliersApi.delete(id); toast.success('Supplier suspended'); load() }
    catch { toast.error('Failed to suspend') }
  }

  return (
    <div>
      <div className="section-header">
        <div><div className="section-eyebrow">Procurement</div><h1 className="section-title">Suppliers</h1></div>
        {canManage && <button className="btn btn-primary" onClick={() => { setEditing(null); setShowModal(true) }}><Plus size={14} />Add Supplier</button>}
      </div>

      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <div style={{ position: 'relative', flex: 1, maxWidth: '300px' }}>
          <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input className="input" placeholder="Search suppliers..." value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: '32px' }} />
        </div>
      </div>

      {loading ? <div className="empty-state"><span className="spinner" /></div> :
        suppliers.length === 0 ? <div className="empty-state"><Users size={32} /><p>No suppliers yet</p></div> :
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Supplier</th><th>Contact</th><th>Email</th><th>Phone</th>
                  <th>GST</th><th>Rating</th><th>Status</th>
                  {canManage && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {suppliers.map(s => (
                  <tr key={s.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{s.name}</div>
                    </td>
                    <td style={{ color: 'var(--text2)' }}>{s.contact_person}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--text2)', fontSize: '12px' }}>
                        <Mail size={11} />{s.email}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--text2)', fontSize: '12px' }}>
                        <Phone size={11} />{s.phone}
                      </div>
                    </td>
                    <td><span style={{ fontFamily: 'var(--mono)', fontSize: '11px', color: 'var(--text3)' }}>{s.gst_number || '—'}</span></td>
                    <td><StarRating rating={s.rating} /></td>
                    <td><span className={`badge badge-${s.status}`}>{s.status}</span></td>
                    {canManage && (
                      <td>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button className="btn btn-ghost btn-sm" onClick={() => { setEditing(s); setShowModal(true) }}>Edit</button>
                          {s.status !== 'suspended' && (
                            <button className="btn btn-danger btn-sm" onClick={() => handleSuspend(s.id)}>Suspend</button>
                          )}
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
