import Sidebar from '../components/Sidebar'
import TopBar from '../components/TopBar'
import ChatWindow from '../components/ChatWindow'
import './CustomerView.css'

export default function CustomerView() {
  return (
    <div className="page-shell">
      <Sidebar />
      <div className="page-content">
        <TopBar section="Workspace" label="Assistant" />
        <div className="customer-body">
          <div className="customer-hero">
            <h2 className="customer-title">Merhaba! Size nasıl yardımcı olabilirim?</h2>
            <p className="customer-sub">Portföydeki ilanlar hakkında sorularınızı yanıtlayayım.</p>
          </div>
          <div className="customer-chat-area">
            <ChatWindow />
          </div>
        </div>
      </div>
    </div>
  )
}
