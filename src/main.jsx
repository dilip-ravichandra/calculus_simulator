import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import FuelConsumptionSimulator from './new'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <FuelConsumptionSimulator />
  </StrictMode>,
)
