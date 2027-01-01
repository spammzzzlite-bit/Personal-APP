/** This is the version that lives online and opens on your phone, not the one the laptop serves itself (see online/). */
export const ONLINE = import.meta.env?.MODE === 'phone'

/** What is said where the two differ. */
export const words = ONLINE
  ? { off: 'You’re offline. It is kept here and goes up by itself.', waits: 'the internet', again: 'There is no internet right now. Try again in a moment.' }
  : { off: 'The app was closed. Open start.bat, and it saves by itself.', waits: 'start.bat', again: 'The app isn’t running. Open start.bat again.' }
