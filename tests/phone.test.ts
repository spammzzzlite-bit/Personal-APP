/** What the phone and the laptop need beside the sync: the code to scan, and a signature Android takes. */
import { createHash, createPublicKey, X509Certificate } from 'node:crypto'
import { expect, it } from 'vitest'
import { qr } from '../src/data/qr'
import { isCounted, stands } from '../src/data/sync'
// @ts-expect-error a plain script, which the laptop runs without anything around it
import { makeKey, sign } from '../online/sign.mjs'

it('draws a code of the right size, with its three corners, and none for what is too long', () => {
  const made = qr('https://personal-app.someone.workers.dev/#join=0123456789abcdef0123456789abcdef')!
  expect(made.length).toBe(37)
  const corner = (x: number, y: number) => Array.from({ length: 7 }, (_, i) => made[y + i].slice(x, x + 7).map(Number).join('')).join()
  for (const [x, y] of [[0, 0], [30, 0], [0, 30]]) expect(corner(x, y)).toBe('1111111,1000001,1011101,1011101,1011101,1000001,1111111')
  // Read back with a real reader when it was written (jsQR, every version from 1 to 10).
  expect(createHash('sha1').update(made.map((r) => r.map(Number).join('')).join()).digest('hex')).toMatchSnapshot()
  expect(qr('x'.repeat(300))).toBeNull()
})
it('a typed number stands over a counted one, also when it is older', () => {
  const [typed, counted] = [{ id: 'a', date: '2027-01-05', count: 6000, created: '1', changed: '1' }, { id: 'a', date: '2027-01-05', count: 9000, from: 'phone' as const, created: '1', changed: '2' }]
  expect([isCounted(typed), isCounted(counted)]).toEqual([false, true])
  expect([stands(typed, counted), stands(counted, typed)]).toEqual(['a', 'b'])
})
it('signs an app with a key of this laptop', () => {
  const key = makeKey()
  const cert = new X509Certificate(Buffer.from(key.certificate, 'base64'))
  expect(cert.verify(cert.publicKey)).toBe(true)
  expect(cert.publicKey.equals(createPublicKey(key.key))).toBe(true)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt32LE(5, 16)
  const made: Buffer = sign(Buffer.concat([Buffer.from('hello'), end]), key)
  expect(made.includes('APK Sig Block 42')).toBe(true)
  // The end says where the list of files begins now.
  expect(made.readUInt32LE(made.length - 6)).toBe(made.length - 22)
})
