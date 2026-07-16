import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { authApi } from '../services/api'
import { useAuthStore } from '../store/auth'
import { Package, ArrowRight } from 'lucide-react'

export default function Login() {
  const navigate = useNavigate()
  const { login } = useAuthStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true)
    try {
      const { data } = await authApi.login({ email, password })
      login(data.user, data.access_token, data.refresh_token)
      navigate('/')
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Login failed') }
    finally { setLoading(false) }
  }

  const demos = [
    { role: 'Super Admin', email: 'admin@warehouse.com', color: '#a21caf' },
    { role: 'WH Manager', email: 'manager@warehouse.com', color: '#3b82f6' },
    { role: 'Procurement', email: 'procurement@warehouse.com', color: '#f59e0b' },
    { role: 'Inv. Staff', email: 'staff@warehouse.com', color: '#10b981' },
  ]

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: 'var(--bg)' }}>
      <div style={{ width: '420px', background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #4338ca 100%)', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '60px 48px', color: 'white' }}>
        <div style={{ marginBottom: '48px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
            <div style={{ width: '44px', height: '44px', background: 'rgba(255,255,255,0.2)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Package size={22} /></div>
            <div><div style={{ fontWeight: 800, fontSize: '20px' }}>WarehouseIQ</div><div style={{ fontSize: '12px', opacity: 0.7 }}>Inventory & Procurement</div></div>
          </div>
          <h1 style={{ fontSize: '28px', fontWeight: 800, lineHeight: 1.2, marginBottom: '12px' }}>Manage your warehouse operations</h1>
          <p style={{ opacity: 0.8, fontSize: '14px', lineHeight: 1.6 }}>Real-time inventory tracking, purchase orders, and procurement workflows.</p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {['✓ Real-time inventory tracking','✓ Purchase order workflows','✓ Stock transfer management','✓ Low stock alerts & analytics'].map(f => <div key={f} style={{ fontSize: '13px', opacity: 0.85 }}>{f}</div>)}
        </div>
      </div>
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px' }}>
        <div style={{ width: '100%', maxWidth: '400px' }}>
          <div style={{ marginBottom: '32px' }}>
            <h2 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '6px' }}>Welcome back</h2>
            <p style={{ color: 'var(--text2)', fontSize: '14px' }}>Sign in to your account to continue</p>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="field"><label className="label">Email Address</label>
              <input className="input" type="email" placeholder="you@company.com" value={email} onChange={e => setEmail(e.target.value)} required autoFocus /></div>
            <div className="field"><label className="label">Password</label>
              <input className="input" type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} required /></div>
            <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: '100%', justifyContent: 'center', padding: '11px', fontSize: '14px', marginBottom: '24px' }}>
              {loading ? <span className="spinner" /> : <ArrowRight size={16} />}
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
          <div className="divider" />
          <div>
            <p style={{ color: 'var(--text3)', fontSize: '11px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: '10px' }}>Demo Accounts</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              {demos.map(a => (
                <button key={a.email} onClick={() => { setEmail(a.email); setPassword('password123') }}
                  style={{ background: 'var(--surface)', border: '1.5px solid var(--border)', borderRadius: 'var(--radius)', padding: '8px 12px', cursor: 'pointer', textAlign: 'left', transition: 'border-color .15s' }}
                  onMouseEnter={e => (e.currentTarget.style.borderColor = a.color)}
                  onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border)')}>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: a.color, marginBottom: '2px' }}>{a.role}</div>
                  <div style={{ fontSize: '10px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{a.email}</div>
                </button>
              ))}
            </div>
            <p style={{ color: 'var(--text3)', fontSize: '10px', marginTop: '8px' }}>Password: password123 · Register first via Swagger if new</p>
          </div>
        </div>
      </div>
    </div>
  )
}
