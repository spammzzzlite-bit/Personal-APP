import { nameIn, siteOf } from '../later/sites'

/** What a link is called by its address alone. */
export const nameOf = (link: string): string => (/^https?:\/\/drive\.google\.com\/(?:drive\/)?(?:u\/\d+\/)?folders?\//i.test(link) || /\/folders\//.test(link) ? 'Drive folder' : nameIn(link) ?? siteOf(link).what)
