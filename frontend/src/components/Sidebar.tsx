import { useNavigate, useLocation } from 'react-router-dom'
import './Sidebar.css'

export default function Sidebar() {
  const navigate = useNavigate()
  const location = useLocation()
  const isAdmin = location.pathname === '/admin'

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-brand-icon">
          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1", fontSize: 22 }}>domain</span>
        </div>
        <div>
          <div className="sidebar-brand-name">Real Estate AI</div>
          <div className="sidebar-brand-sub">Intelligent Concierge</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        <button
          className={`sidebar-nav-item ${!isAdmin ? 'active' : ''}`}
          onClick={() => navigate('/')}
        >
          <span className="material-symbols-outlined">chat_bubble</span>
          <span>Assistant</span>
        </button>
      </nav>

      <div className="sidebar-footer">
        <button className="sidebar-nav-item">
          <span className="material-symbols-outlined">account_circle</span>
          <span>Profile</span>
        </button>
        <button className="sidebar-nav-item">
          <span className="material-symbols-outlined">logout</span>
          <span>Logout</span>
        </button>
      </div>
    </aside>
  )
}
