import { createHash, createPrivateKey, createPublicKey, createSign, generateKeyPairSync, randomBytes } from 'node:crypto'

/*
 * Signs the phone's app with a key that only your laptop has, so that the phone takes the next version as the same app.
 * APK Signature Scheme v2: source.android.com/docs/security/features/apksigning/v2. Checked against Android's own apksigner in
 * .github/workflows/android.yml.
 */
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b }
const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b }
/** With its length in front. */
const long = (...parts) => { const b = Buffer.concat(parts); return Buffer.concat([u32(b.length), b]) }

const der = (tag, ...parts) => {
  const b = Buffer.concat(parts)
  const n = b.length
  return Buffer.concat([Buffer.from(n < 128 ? [tag, n] : n < 256 ? [tag, 0x81, n] : [tag, 0x82, n >> 8, n & 255]), b])
}
/** A certificate that says nothing but the app's name. Android only looks at whether it is the same one again. */
function certificate(key) {
  const rsa = der(0x30, Buffer.from('06092a864886f70d01010b0500', 'hex'))
  const name = der(0x30, der(0x31, der(0x30, Buffer.from('0603550403', 'hex'), der(0x0c, Buffer.from('Personal App')))))
  const until = der(0x30, der(0x17, Buffer.from('250101000000Z')), der(0x18, Buffer.from('20600101000000Z')))
  const serial = randomBytes(8)
  serial[0] = (serial[0] & 0x7f) | 1
  const body = der(0x30, der(0xa0, der(0x02, Buffer.from([2]))), der(0x02, serial), rsa, name, until, name, createPublicKey(key).export({ type: 'spki', format: 'der' }))
  return der(0x30, body, rsa, der(0x03, Buffer.from([0]), createSign('sha256').update(body).sign(key)))
}
export function makeKey() {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  return { key: privateKey.export({ type: 'pkcs8', format: 'pem' }), certificate: certificate(privateKey).toString('base64') }
}

const MB = 1 << 20
/** apk: the unsigned file. Gives back the signed one. */
export function sign(apk, { key, certificate: cert }) {
  const end = apk.lastIndexOf(Buffer.from('504b0506', 'hex'))
  const central = apk.readUInt32LE(end + 16)
  const parts = [apk.subarray(0, central), apk.subarray(central, end), apk.subarray(end)]
  const pieces = parts.flatMap((p) => Array.from({ length: Math.ceil(p.length / MB) }, (_, i) => p.subarray(i * MB, (i + 1) * MB)))
  const prints = pieces.map((p) => createHash('sha256').update(Buffer.concat([Buffer.from([0xa5]), u32(p.length)])).update(p).digest())
  const digest = createHash('sha256').update(Buffer.concat([Buffer.from([0x5a]), u32(pieces.length), ...prints])).digest()
  const how = u32(0x0103)
  const mine = createPrivateKey(key)
  const data = Buffer.concat([long(long(how, long(digest))), long(long(Buffer.from(cert, 'base64'))), long()])
  const signer = long(long(data), long(long(how, long(createSign('sha256').update(data).sign(mine)))), long(createPublicKey(mine).export({ type: 'spki', format: 'der' })))
  const pair = Buffer.concat([u32(0x7109871a), long(signer)])
  const size = u64(8 + pair.length + 8 + 16)
  const block = Buffer.concat([size, u64(pair.length), pair, size, Buffer.from('APK Sig Block 42')])
  const last = Buffer.from(parts[2])
  last.writeUInt32LE(central + block.length, 16)
  return Buffer.concat([parts[0], block, parts[1], last])
}
