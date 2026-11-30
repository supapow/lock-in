import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'

/**
 * Generates the app icons without a canvas dependency: a pure RGBA buffer,
 * zlib-deflated into a PNG. Same geometry as public/icons/icon.svg.
 */

const ACID: RGBA = [216, 255, 62, 255]
const BLACK: RGBA = [8, 9, 10, 255]
const RED: RGBA = [255, 59, 48, 255]

type RGBA = [number, number, number, number]

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let index = 0; index < 256; index += 1) {
    let value = index
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    }
    table[index] = value >>> 0
  }
  return table
})()

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const name = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])))
  return Buffer.concat([length, name, data, crc])
}

function png(width: number, height: number, pixels: Buffer): Buffer {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 6
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let row = 0; row < height; row += 1) {
    raw[row * (stride + 1)] = 0
    pixels.copy(raw, row * (stride + 1) + 1, row * stride, row * stride + stride)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function draw(size: number): Buffer {
  const pixels = Buffer.alloc(size * size * 4)
  const paint = (x0: number, y0: number, x1: number, y1: number, color: RGBA) => {
    const left = Math.round(x0 * size)
    const top = Math.round(y0 * size)
    const right = Math.round(x1 * size)
    const bottom = Math.round(y1 * size)
    for (let y = Math.max(0, top); y < Math.min(size, bottom); y += 1) {
      for (let x = Math.max(0, left); x < Math.min(size, right); x += 1) {
        const offset = (y * size + x) * 4
        pixels[offset] = color[0]
        pixels[offset + 1] = color[1]
        pixels[offset + 2] = color[2]
        pixels[offset + 3] = color[3]
      }
    }
  }

  paint(0, 0, 1, 1, ACID)
  // L
  paint(0.2, 0.18, 0.36, 0.74, BLACK)
  paint(0.2, 0.74, 0.54, 0.84, BLACK)
  // !
  paint(0.61, 0.18, 0.72, 0.56, RED)
  paint(0.61, 0.66, 0.72, 0.84, RED)
  return pixels
}

const out = new URL('../public/icons/', import.meta.url)
mkdirSync(out, { recursive: true })

for (const size of [32, 180, 192, 512, 1024]) {
  writeFileSync(new URL(`icon-${size}.png`, out), png(size, size, draw(size)))
}

writeFileSync(
  new URL('icon.svg', out),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#d8ff3e"/>
  <rect x="20" y="18" width="16" height="56" fill="#08090a"/>
  <rect x="20" y="74" width="34" height="10" fill="#08090a"/>
  <rect x="61" y="18" width="11" height="38" fill="#ff3b30"/>
  <rect x="61" y="66" width="11" height="18" fill="#ff3b30"/>
</svg>
`,
)

console.log('Wrote icons to public/icons')
