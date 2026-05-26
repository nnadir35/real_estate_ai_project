import { BrowserRouter, Routes, Route } from 'react-router-dom'
import CustomerView from './pages/CustomerView'
import AdminView from './pages/AdminView'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CustomerView />} />
        <Route path="/admin" element={<AdminView />} />
      </Routes>
    </BrowserRouter>
  )
}
