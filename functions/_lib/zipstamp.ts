// Adds one text file to a finished .zip without unpacking it: the license file of the buyer, written at download time.
// The packs are built once (tools/accounts/content.mjs) and stored in R2; this is what makes each download traceable to an order.
// Stored (no compression), UTF-8 name, no ZIP64: the packs are far below 65,535 files and 4 GB.

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = TABLE[(c ^ data[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1; // same fixed date as the packer

/** Returns a new zip with `name` added. Throws when the input is not a plain zip, so the caller can serve the original. */
export function addFile(zip: Uint8Array, name: string, text: string): Uint8Array {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // End of central directory: 22 bytes when there is no archive comment (ours never has one); search back a little anyway.
  let eocd = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 22 - 65535); i--) if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a zip');
  const count = view.getUint16(eocd + 10, true), cdSize = view.getUint32(eocd + 12, true), cdOffset = view.getUint32(eocd + 16, true);
  if (count === 0xffff || cdOffset === 0xffffffff || cdOffset + cdSize > eocd) throw new Error('zip64 or damaged zip');

  const enc = new TextEncoder(), n = enc.encode(name), data = enc.encode(text), crc = crc32(data);
  const local = new Uint8Array(30 + n.length), lv = new DataView(local.buffer);
  lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true);
  lv.setUint16(12, DOS_DATE, true); lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true);
  lv.setUint16(26, n.length, true); local.set(n, 30);
  const cd = new Uint8Array(46 + n.length), cv = new DataView(cd.buffer);
  cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
  cv.setUint16(14, DOS_DATE, true); cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
  cv.setUint16(28, n.length, true); cv.setUint32(42, cdOffset, true); cd.set(n, 46); // the new entry sits where the directory used to start

  const added = local.length + data.length;
  const out = new Uint8Array(zip.length + added + cd.length);
  out.set(zip.subarray(0, cdOffset), 0);                      // every existing entry, untouched
  out.set(local, cdOffset); out.set(data, cdOffset + local.length);
  out.set(zip.subarray(cdOffset, cdOffset + cdSize), cdOffset + added); // the old directory, moved down
  out.set(cd, cdOffset + added + cdSize);
  const end = cdOffset + added + cdSize + cd.length;
  out.set(zip.subarray(eocd, eocd + 22), end);
  const ev = new DataView(out.buffer, end, 22);
  ev.setUint16(8, count + 1, true); ev.setUint16(10, count + 1, true);
  ev.setUint32(12, cdSize + cd.length, true); ev.setUint32(16, cdOffset + added, true); ev.setUint16(20, 0, true);
  return out.subarray(0, end + 22);
}

/** The text of the license file placed in a download. `number` identifies the purchase, never the person. */
export const licenseText = (slug: string, number: string, date: string, site: string): string =>
  `AI Library Hub · license for this download\n\nItem: ${slug}\nLicense number: ${number}\nDownloaded: ${date}\n\n` +
  `Copyright (c) 2026 AI Library Hub. All rights reserved.\n\n` +
  `This copy is licensed to the holder of the license number above. You may use the item in unlimited personal, commercial and\n` +
  `client projects and change the code as much as you need. You may not resell or redistribute it as a library, template pack\n` +
  `or competing catalog, and you may not remove the copyright notices from the source files you pass on.\n\n` +
  `Full license: ${site}/#/license\nThird-party parts keep their own licenses: see each THIRD_PARTY.md file.\n`;
