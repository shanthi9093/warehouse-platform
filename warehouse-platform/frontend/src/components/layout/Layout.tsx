import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../store/auth'
import { notificationsApi } from '../../services/api'
import { LayoutDashboard, Warehouse, Users, Package, BarChart3, ShoppingCart, ArrowRightLeft, Bell, LogOut, ChevronLeft, ChevronRight, AlertTriangle, TrendingUp } from 'lucide-react'

const NAV = [
  { label: 'OVERVIEW', items: [{ path: '/', label: 'Dashboard', icon: LayoutDashboard }, { path: '/analytics', label: 'Analytics', icon: TrendingUp }] },
  { label: 'WAREHOUSE', items: [{ path: '/warehouses', label: 'Warehouses', icon: Warehouse }, { path: '/inventory', label: 'Inventory', icon: Package }, { path: '/transfers', label: 'Transfers', icon: ArrowRightLeft }] },
  { label: 'PROCUREMENT', items: [{ path: '/suppliers', label: 'Suppliers', icon: Users }, { path: '/purchase-orders', label: 'Purchase Orders', icon: ShoppingCart }, { path: '/products', label: 'Products', icon: Package }] },
  { label: 'OPERATIONS', items: [{ path: '/alerts', label: 'Alerts', icon: AlertTriangle }] },
]
const roleColors: Record<string, string> = { super_admin: '#a21caf', warehouse_manager: '#3b82f6', inventory_staff: '#10b981', procurement_officer: '#f59e0b' }
const roleLabels: Record<string, string> = { super_admin: 'Super Admin', warehouse_manager: 'WH Manager', inventory_staff: 'Inv. Staff', procurement_officer: 'Procurement' }

export default function Layout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuthStore()
  const [collapsed, setCollapsed] = useState(false)
  const [notifCount, setNotifCount] = useState(0)

  useEffect(() => {
    const load = () => notificationsApi.list().then(({ data }) => setNotifCount(data.filter((n: any) => !n.is_read).length)).catch(() => {})
    load()
    const t = setInterval(load, 30000)
    return () => clearInterval(t)
  }, [])

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <aside style={{ width: collapsed ? '56px' : '224px', background: 'var(--surface)', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', transition: 'width .2s ease', overflow: 'hidden', flexShrink: 0 }}>
        <div style={{ padding: collapsed ? '16px 0' : '16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '10px', justifyContent: collapsed ? 'center' : 'space-between' }}>
          {!collapsed && <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><div style={{ width: '30px', height: '30px', background: 'var(--primary)', borderRadius: '7px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Package size={15} color="white" /></div><div><div style={{ fontWeight: 800, fontSize: '14px' }}>WarehouseIQ</div><div style={{ fontSize: '10px', color: 'var(--text3)' }}>v1.0</div></div></div>}
          {collapsed && <div style={{ width: '30px', height: '30px', background: 'var(--primary)', borderRadius: '7px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Package size={15} color="white" /></div>}
          <button onClick={() => setCollapsed(c => !c)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', display: 'flex', borderRadius: '5px', padding: '3px' }}>
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>
        <nav style={{ flex: 1, padding: '8px', overflowY: 'auto', overflowX: 'hidden' }}>
          {NAV.map(group => (
            <div key={group.label}>
              {!collapsed && <div className="sidebar-group-label">{group.label}</div>}
              {group.items.map(({ path, label, icon: Icon }) => {
                const active = location.pathname === path
                return <button key={path} className={`nav-item ${active ? 'active' : ''}`} onClick={() => navigate(path)} title={collapsed ? label : undefined} style={{ justifyContent: collapsed ? 'center' : 'flex-start', marginBottom: '2px' }}><Icon size={16} />{!collapsed && <span>{label}</span>}</button>
              })}
            </div>
          ))}
        </nav>
        <div style={{ padding: '8px', borderTop: '1px solid var(--border)' }}>
          {!collapsed && user && <div style={{ padding: '10px 12px', background: 'var(--bg)', borderRadius: 'var(--radius)', marginBottom: '6px' }}><div style={{ fontWeight: 700, fontSize: '12px', marginBottom: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.full_name}</div><div style={{ fontSize: '10px', fontWeight: 600, color: roleColors[user.role] || 'var(--primary)' }}>{roleLabels[user.role] || user.role}</div></div>}
          <button className="nav-item" onClick={() => { logout(); navigate('/login') }} title={collapsed ? 'Sign Out' : undefined} style={{ justifyContent: collapsed ? 'center' : 'flex-start', color: 'var(--red)' }}><LogOut size={15} />{!collapsed && <span>Sign Out</span>}</button>
        </div>
      </aside>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <header style={{ height: '52px', background: 'var(--surface)', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', flexShrink: 0 }}>
          <div style={{ fontSize: '12px', color: 'var(--text3)' }}>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button onClick={() => navigate('/alerts')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text2)', position: 'relative', display: 'flex', padding: '6px', borderRadius: 'var(--radius)' }}>
              <Bell size={18} />
              {notifCount > 0 && <span style={{ position: 'absolute', top: 2, right: 2, background: 'var(--red)', color: 'white', fontSize: '9px', fontWeight: 700, width: '14px', height: '14px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{notifCount > 9 ? '9+' : notifCount}</span>}
            </button>
            {user && <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '5px 12px', background: 'var(--bg)', borderRadius: '20px', border: '1px solid var(--border)' }}><div style={{ width: '24px', height: '24px', borderRadius: '50%', background: roleColors[user.role] || 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700, color: 'white' }}>{user.full_name.charAt(0).toUpperCase()}</div><span style={{ fontSize: '12px', fontWeight: 600 }}>{user.full_name}</span></div>}
          </div>
        </header>
        <main style={{ flex: 1, overflow: 'auto', padding: '24px' }}>{children}</main>
      </div>
    </div>
  )
}
