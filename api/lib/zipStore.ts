export type ZipStoreFile = {
  name: string;
  data: Uint8Array;
  date?: Date;
};

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let value = i;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  CRC_TABLE[i] = value >>> 0;
}

export function crc32(data: Uint8Array) {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime = ((date.getHours() & 0x1f) << 11) | ((date.getMinutes() & 0x3f) << 5) | (Math.floor(date.getSeconds() / 2) & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | (((date.getMonth() + 1) & 0xf) << 5) | (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

function writeUInt16(target: Uint8Array, offset: number, value: number) {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
}

function writeUInt32(target: Uint8Array, offset: number, value: number) {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
  target[offset + 2] = (value >>> 16) & 0xff;
  target[offset + 3] = (value >>> 24) & 0xff;
}

function concatBytes(parts: Uint8Array[]) {
  const total = parts.reduce((sum, part) => sum + part.byteLength, 0);
  const output = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.byteLength;
  }
  return output;
}

export function createStoreZip(files: ZipStoreFile[]) {
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  const now = new Date();

  for (const file of files) {
    const name = encoder.encode(file.name.replace(/\\/g, "/"));
    const data = file.data;
    const crc = crc32(data);
    const { dosTime, dosDate } = dosDateTime(file.date ?? now);
    const local = new Uint8Array(30 + name.byteLength);
    writeUInt32(local, 0, 0x04034b50);
    writeUInt16(local, 4, 20);
    writeUInt16(local, 6, 0x0800);
    writeUInt16(local, 8, 0);
    writeUInt16(local, 10, dosTime);
    writeUInt16(local, 12, dosDate);
    writeUInt32(local, 14, crc);
    writeUInt32(local, 18, data.byteLength);
    writeUInt32(local, 22, data.byteLength);
    writeUInt16(local, 26, name.byteLength);
    writeUInt16(local, 28, 0);
    local.set(name, 30);
    const localFull = concatBytes([local, data]);
    locals.push(localFull);

    const central = new Uint8Array(46 + name.byteLength);
    writeUInt32(central, 0, 0x02014b50);
    writeUInt16(central, 4, 20);
    writeUInt16(central, 6, 20);
    writeUInt16(central, 8, 0x0800);
    writeUInt16(central, 10, 0);
    writeUInt16(central, 12, dosTime);
    writeUInt16(central, 14, dosDate);
    writeUInt32(central, 16, crc);
    writeUInt32(central, 20, data.byteLength);
    writeUInt32(central, 24, data.byteLength);
    writeUInt16(central, 28, name.byteLength);
    writeUInt16(central, 30, 0);
    writeUInt16(central, 32, 0);
    writeUInt16(central, 34, 0);
    writeUInt16(central, 36, 0);
    writeUInt32(central, 38, 0);
    writeUInt32(central, 42, offset);
    central.set(name, 46);
    centrals.push(central);
    offset += localFull.byteLength;
  }

  const centralDir = concatBytes(centrals);
  const end = new Uint8Array(22);
  writeUInt32(end, 0, 0x06054b50);
  writeUInt16(end, 4, 0);
  writeUInt16(end, 6, 0);
  writeUInt16(end, 8, files.length);
  writeUInt16(end, 10, files.length);
  writeUInt32(end, 12, centralDir.byteLength);
  writeUInt32(end, 16, offset);
  writeUInt16(end, 20, 0);
  return concatBytes([...locals, centralDir, end]);
}

export function readStoreZip(zip: Uint8Array) {
  const files: Array<{ name: string; data: Uint8Array }> = [];
  let offset = 0;
  const decoder = new TextDecoder();
  while (offset + 30 <= zip.byteLength) {
    const signature = zip[offset] | (zip[offset + 1] << 8) | (zip[offset + 2] << 16) | (zip[offset + 3] << 24);
    if (signature !== 0x04034b50) break;
    const nameLength = zip[offset + 26] | (zip[offset + 27] << 8);
    const extraLength = zip[offset + 28] | (zip[offset + 29] << 8);
    const size = zip[offset + 18] | (zip[offset + 19] << 8) | (zip[offset + 20] << 16) | (zip[offset + 21] << 24);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    files.push({
      name: decoder.decode(zip.subarray(nameStart, nameStart + nameLength)),
      data: zip.subarray(dataStart, dataStart + size),
    });
    offset = dataStart + size;
  }
  return files;
}
