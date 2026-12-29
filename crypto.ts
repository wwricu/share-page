const CHUNK_BYTES = 16 * 1024 * 1024
const HEADER_BYTES = 4 + 8
const IV_BYTES = 12
const TAG_BYTES = 16
const RECORD_OVERHEAD = IV_BYTES + TAG_BYTES

function toB64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromB64Url(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export function randomKey(): string {
  return toB64Url(crypto.getRandomValues(new Uint8Array(32)))
}

async function importKey(key: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', fromB64Url(key), 'AES-GCM', false, ['encrypt', 'decrypt'])
}

function chunkAad(header: Uint8Array, index: number): Uint8Array<ArrayBuffer> {
  const aad = new Uint8Array(header.length + 4)
  aad.set(header)
  new DataView(aad.buffer).setUint32(header.length, index)
  return aad
}

export function encryptedFileSize(size: number): number {
  return HEADER_BYTES + size + Math.ceil(size / CHUNK_BYTES) * RECORD_OVERHEAD
}

export async function encryptFile(key: string, file: Blob): Promise<Blob> {
  const cryptoKey = await importKey(key)
  const header = new Uint8Array(HEADER_BYTES)
  const view = new DataView(header.buffer)
  view.setUint32(0, CHUNK_BYTES)
  view.setBigUint64(4, BigInt(file.size))
  const parts: Blob[] = [new Blob([header])]
  for (let offset = 0, index = 0; offset < file.size; offset += CHUNK_BYTES, index++) {
    const data = new Uint8Array(await file.slice(offset, offset + CHUNK_BYTES).arrayBuffer())
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
    const cipher = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: chunkAad(header, index) },
      cryptoKey,
      data
    )
    parts.push(new Blob([iv, cipher]))
  }
  return new Blob(parts)
}

export async function decryptFile(key: string, res: Response, expectedSize: number | null = null): Promise<Blob> {
  if (res.body === null) throw new Error('Empty response body')
  const reader = res.body.getReader()
  let buffer = new Uint8Array(0)
  async function readExact(length: number): Promise<Uint8Array<ArrayBuffer>> {
    const out = new Uint8Array(length)
    let filled = 0
    while (filled < length) {
      if (buffer.length === 0) {
        const { done, value } = await reader.read()
        if (done || value === undefined) throw new Error('Unexpected end of file')
        buffer = value
      }
      const n = Math.min(buffer.length, length - filled)
      out.set(buffer.subarray(0, n), filled)
      filled += n
      buffer = buffer.subarray(n)
    }
    return out
  }
  try {
    const header = await readExact(HEADER_BYTES)
    const view = new DataView(header.buffer, header.byteOffset, header.byteLength)
    const chunkSize = view.getUint32(0)
    if (chunkSize !== CHUNK_BYTES) throw new Error('Invalid chunk size')
    const totalSize = Number(view.getBigUint64(4))
    if (!Number.isSafeInteger(totalSize) || totalSize < 0) throw new Error('Invalid file size')
    if (expectedSize !== null && expectedSize !== encryptedFileSize(totalSize)) throw new Error('Unexpected file size')
    const cryptoKey = await importKey(key)
    const parts: Blob[] = []
    let remaining = totalSize
    for (let index = 0; remaining > 0; index++) {
      const plainLength = Math.min(chunkSize, remaining)
      const record = await readExact(IV_BYTES + plainLength + TAG_BYTES)
      const iv = record.slice(0, IV_BYTES)
      const cipher = record.slice(IV_BYTES)
      const plain = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv, additionalData: chunkAad(header, index) },
        cryptoKey,
        cipher
      )
      parts.push(new Blob([plain]))
      remaining -= plainLength
    }
    if (buffer.length > 0) throw new Error('Unexpected trailing data')
    const { done, value } = await reader.read()
    if (!done || (value !== undefined && value.length > 0)) throw new Error('Unexpected trailing data')
    return new Blob(parts)
  } finally {
    await reader.cancel().catch(() => undefined)
  }
}

export async function encryptText(key: string, text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const cipher = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv }, await importKey(key), new TextEncoder().encode(text)))
  const out = new Uint8Array(IV_BYTES + cipher.length)
  out.set(iv, 0)
  out.set(cipher, IV_BYTES)
  return toB64Url(out)
}

export async function decryptText(key: string, content: string): Promise<string> {
  const raw = fromB64Url(content)
  const iv = raw.slice(0, IV_BYTES)
  const cipher = raw.slice(IV_BYTES)
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await importKey(key), cipher))
}
