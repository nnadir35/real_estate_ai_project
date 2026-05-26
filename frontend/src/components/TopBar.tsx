import './TopBar.css'

interface Props {
  section: string
  label: string
}

export default function TopBar({ section, label }: Props) {
  return (
    <header className="topbar">
      <div className="topbar-breadcrumb">
        <span className="topbar-section">{section}</span>
        <span className="topbar-sep">/</span>
        <span className="topbar-label">{label}</span>
      </div>
      <div className="topbar-actions">
        <button className="topbar-icon-btn">
          <span className="material-symbols-outlined">notifications</span>
        </button>
        <button className="topbar-icon-btn">
          <span className="material-symbols-outlined">help_outline</span>
        </button>
        <div className="topbar-avatar">AI</div>
      </div>
    </header>
  )
}
