import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque/standard.css'
import '@fontsource-variable/instrument-sans/index.css'
import './styles.css'
import './health/places.css'
import './home/home.css'
import './calendar/calendar.css'
import './health/desk.css'
import './desk/kit.css'
import './college/college.css'
import './money/money.css'
import './outreach/outreach.css'
import './patterns/patterns.css'
import './anything/anything.css'
import './small/small.css'
import { App } from './App'
import { Catch } from './desk/Catch'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Catch what="app"><App /></Catch>
  </StrictMode>,
)
