import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

/** What makes the pages an app on a phone: its name and icons, and that it opens without a net. */
export function phone(): Plugin {
  const own = (name: string) => readFileSync(new URL(`./phone/${name}`, import.meta.url))
  return {
    name: 'phone',
    transformIndexHtml: () => [
      { tag: 'link', attrs: { rel: 'manifest', href: '/app.webmanifest' }, injectTo: 'head' },
      { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/icon-192.png' }, injectTo: 'head' },
      { tag: 'meta', attrs: { name: 'robots', content: 'noindex' }, injectTo: 'head' },
    ],
    generateBundle(_, bundle) {
      const emit = (fileName: string, source: string | Uint8Array) => this.emitFile({ type: 'asset', fileName, source })
      for (const name of ['app.webmanifest', 'icon-192.png', 'icon-512.png', '_headers']) emit(name, own(name))
      // Fonts for other alphabets are only fetched when they are needed.
      const shell = ['/', '/icon.svg', '/app.webmanifest', '/icon-192.png', ...Object.keys(bundle).filter((n) => n.startsWith('assets/') && !/(vietnamese|latin-ext)/.test(n)).map((n) => `/${n}`)]
      const version = createHash('sha256').update(Object.values(bundle).map((f) => ('code' in f ? f.code : String(f.source))).join('')).digest('hex').slice(0, 12)
      emit('sw.js', own('sw.js').toString().replace('__SHELL__', JSON.stringify(shell)).replace('__VERSION__', version))
    },
  }
}
