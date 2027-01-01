import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque/standard.css'
import '@fontsource-variable/instrument-sans/index.css'
import './styles.css'
import './health/places.css'
import './calendar/calendar.css'
import './health/desk.css'
import './desk/kit.css'
import './college/college.css'
import './money/money.css'
import './outreach/outreach.css'
import './patterns/patterns.css'
import './anything/anything.css'
import './small/small.css'
import './small/phone.css'
import { App } from './App'
import { Catch } from './desk/Catch'
import { ONLINE } from './data/where'
import { Gate } from './small/Door'
import { stand } from './small/stand'

if (ONLINE) stand()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Catch what="app">{ONLINE ? <Gate><App /></Gate> : <App />}</Catch>
  </StrictMode>,
)
