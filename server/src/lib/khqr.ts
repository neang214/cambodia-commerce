/**
 * KHQR (Bakong) uses the EMVCo merchant-presented QR format: a flat list of
 * tag(2) + length(2) + value records, ending with tag 63 (CRC-16/CCITT-FALSE).
 * Shops copy the text of their static KHQR from their banking app. We only check that
 * it is well formed so a typo cannot show customers a QR that no bank app can scan.
 */

export function crc16(input: string): number {
  let crc = 0xffff;
  for (const byte of Buffer.from(input, 'utf8')) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}

/** Walks the top-level records. Returns null when the lengths do not add up exactly. */
function parseRecords(payload: string): Map<string, string> | null {
  const records = new Map<string, string>();
  const bytes = Buffer.from(payload, 'utf8');
  let i = 0;
  while (i < bytes.length) {
    if (i + 4 > bytes.length) return null;
    const tag = bytes.subarray(i, i + 2).toString('utf8');
    const len = Number(bytes.subarray(i + 2, i + 4).toString('utf8'));
    if (!/^\d{2}$/.test(tag) || !Number.isInteger(len)) return null;
    if (i + 4 + len > bytes.length) return null;
    if (records.has(tag)) return null;
    records.set(tag, bytes.subarray(i + 4, i + 4 + len).toString('utf8'));
    i += 4 + len;
  }
  return records;
}

export function isValidKhqr(payload: string): boolean {
  if (payload.length < 30 || payload.length > 512 || !payload.startsWith('000201')) return false;
  const records = parseRecords(payload);
  const crc = records?.get('63');
  if (!records || !crc || !/^[0-9A-F]{4}$/.test(crc)) return false;
  // The CRC covers everything before its own value, including the "6304" header.
  const body = payload.slice(0, -4);
  if (!payload.endsWith(crc) || !body.endsWith('6304')) return false;
  return crc16(body).toString(16).toUpperCase().padStart(4, '0') === crc;
}
