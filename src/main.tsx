import { createRoot } from 'react-dom/client'
import '@fontsource-variable/dm-sans/index.css'
import './style.css'
import './explore.css'
import './pages.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(<App />)
