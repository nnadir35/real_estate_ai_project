import ChatWindow from '../components/ChatWindow'
import './CustomerView.css'

export default function CustomerView() {
  return (
    <div className="customer-view">
      <header className="customer-header">
        <h1>🏠 Merhaba! Size nasıl yardımcı olabilirim?</h1>
      </header>
      <main className="customer-main">
        <ChatWindow />
      </main>
    </div>
  )
}
