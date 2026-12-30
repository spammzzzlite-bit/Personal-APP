import type { Page } from '../Header'

/** The areas as small line drawings, one for each. */
const drawn: Record<Page | 'more', string> = {
  // the fields it is made of
  home: 'M4 4H20V20H4ZM4 10H20M10 10V20M10 15H20',
  // you
  health: 'M12 3.500A3.200 3.200 0 1 0 12 9.900A3.200 3.200 0 1 0 12 3.500ZM4.500 20V17.500A4.500 4.500 0 0 1 9 13H15A4.500 4.500 0 0 1 19.500 17.500V20',
  // a day among others
  calendar: 'M4 5.500H20V20H4ZM4 9.800H20M8 3.500V7M16 3.500V7M8 13.500H11V16.500H8Z',
  // books, one of them leaning
  college: 'M3.500 20H20.500M5 20V5H9V20M9 20V8H12.500V20M14 9.200L17.400 8.200L20.200 19.200',
  // a month as stairs
  money: 'M3.500 20H20.500V5.500H16.200V10H12V14.500H7.800V17.500H3.500Z',
  // a letter
  outreach: 'M3.500 6H20.500V18.500H3.500ZM3.500 7L12 13.500L20.500 7',
  // the round window
  patterns: 'M12 3.500A8.500 8.500 0 1 0 12 20.500A8.500 8.500 0 1 0 12 3.500ZM12 3.500V20.500M3.500 12H20.500',
  // the edges of a drawer
  later: 'M4 13H20V20H4ZM6 9.800H18M7.500 6.800H16.500M9 4H15M10 16.500H14',
  more: 'M5.500 12H5.600M12 12H12.100M18.500 12H18.600',
}
export const AreaSign = ({ id, size = 24 }: { id: Page | 'more'; size?: number }) => (
  <svg className="sign" data-sign={id} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={drawn[id]} /></svg>
)
export const Glass = () => <svg className="sign" width="20" height="20" viewBox="0 0 17 17" aria-hidden="true"><circle cx="7.500" cy="7.500" r="5" /><path d="M11.300 11.300L15 15" /></svg>
export const Copies = () => <svg className="sign" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.500 8.500H20V20H8.500ZM15.500 8.500V4H4V15.500H8.500" /></svg>
export const Back = () => <svg className="sign" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.500 5L4 9.500L8.500 14M4 9.500H14.500A5 5 0 0 1 14.500 19.500H9" /></svg>
/** Back into the field this came from. */
export const Fold = () => <svg className="sign" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.500L12 15.500L18 9.500" /></svg>
