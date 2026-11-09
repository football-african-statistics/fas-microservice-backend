import { inflateRawSync } from 'zlib';

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_DIR_SIGNATURE = 0x02014b50;
const EOCD_MIN_SIZE = 22;
const MAX_COMMENT_SIZE = 0xffff;

const METHOD_STORED = 0;
const METHOD_DEFLATE = 8;

/**
 * Minimal ZIP reader built on Node's zlib (no third-party dependency).
 * Walks the central directory and returns `{ path: bytes }` for every file.
 * Supports the methods MinerU emits: 0 (stored) and 8 (deflate).
 * Not a general-purpose unzipper: no ZIP64, encryption or multi-disk archives.
 */
export function readZip(buf: Buffer): Record<string, Buffer> {
  const eocd = findEndOfCentralDirectory(buf);
  const entryCount = buf.readUInt16LE(eocd + 10);
  let offset = buf.readUInt32LE(eocd + 16);
  const files: Record<string, Buffer> = {};

  for (let i = 0; i < entryCount; i++) {
    if (buf.readUInt32LE(offset) !== CENTRAL_DIR_SIGNATURE) {
      throw new Error('Corrupt ZIP: bad central directory entry');
    }
    const method = buf.readUInt16LE(offset + 10);
    const compressedSize = buf.readUInt32LE(offset + 20);
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localHeader = buf.readUInt32LE(offset + 42);
    const name = buf.toString('utf8', offset + 46, offset + 46 + nameLen);
    offset += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith('/')) continue; // directory entry

    // The local header may carry different name/extra lengths than the central one.
    const dataStart =
      localHeader + 30 + buf.readUInt16LE(localHeader + 26) + buf.readUInt16LE(localHeader + 28);
    const raw = buf.subarray(dataStart, dataStart + compressedSize);
    files[name] = decompress(raw, method, name);
  }
  return files;
}

function findEndOfCentralDirectory(buf: Buffer): number {
  const stop = Math.max(0, buf.length - EOCD_MIN_SIZE - MAX_COMMENT_SIZE);
  for (let i = buf.length - EOCD_MIN_SIZE; i >= stop; i--) {
    if (buf.readUInt32LE(i) === EOCD_SIGNATURE) return i;
  }
  throw new Error('Not a valid ZIP: end of central directory not found');
}

function decompress(raw: Buffer, method: number, name: string): Buffer {
  if (method === METHOD_STORED) return Buffer.from(raw);
  if (method === METHOD_DEFLATE) return inflateRawSync(raw);
  throw new Error(`Unsupported ZIP compression method ${method} for ${name}`);
}
