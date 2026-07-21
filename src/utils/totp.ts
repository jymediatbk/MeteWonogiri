function base32ToBuf(str: string): Uint8Array {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  const cleanStr = str.replace(/=+$/, '').toUpperCase();
  for (let i = 0; i < cleanStr.length; i++) {
    const val = alphabet.indexOf(cleanStr[i]);
    if (val === -1) throw new Error('Invalid base32 character: ' + cleanStr[i]);
    bits += val.toString(2).padStart(5, '0');
  }
  const buf = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < buf.length; i++) {
    buf[i] = parseInt(bits.substring(i * 8, i * 8 + 8), 2);
  }
  return buf;
}

export async function generateTOTP(secretBase32: string, offsetStep = 0): Promise<string> {
  const keyBytes = base32ToBuf(secretBase32);
  const epoch = Math.floor(Date.now() / 1000);
  const time = Math.floor(epoch / 30) + offsetStep;
  
  const timeBuffer = new ArrayBuffer(8);
  const dataView = new DataView(timeBuffer);
  dataView.setUint32(0, 0); 
  dataView.setUint32(4, time);

  const key = await window.crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );

  const signature = await window.crypto.subtle.sign(
    'HMAC',
    key,
    timeBuffer
  );

  const sigBytes = new Uint8Array(signature);
  const offset = sigBytes[sigBytes.length - 1] & 0xf;
  
  const binary =
    ((sigBytes[offset] & 0x7f) << 24) |
    ((sigBytes[offset + 1] & 0xff) << 16) |
    ((sigBytes[offset + 2] & 0xff) << 8) |
    (sigBytes[offset + 3] & 0xff);

  let otp = (binary % 1000000).toString();
  while (otp.length < 6) {
    otp = '0' + otp;
  }
  return otp;
}

export async function verifyTOTP(secretBase32: string, code: string): Promise<boolean> {
  const cleanCode = code.trim().replace(/\s/g, '');
  if (!/^\d{6}$/.test(cleanCode)) return false;
  
  // Widen validation window to ±4 steps (covers 2 minutes past/future drift)
  // to ensure users with slightly desynchronized mobile device clocks can log in.
  for (let step = -4; step <= 4; step++) {
    const generated = await generateTOTP(secretBase32, step);
    if (cleanCode === generated) {
      return true;
    }
  }
  
  return false;
}

export function generateRandomBase32Secret(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let result = '';
  const randomValues = new Uint32Array(16);
  window.crypto.getRandomValues(randomValues);
  for (let i = 0; i < 16; i++) {
    result += alphabet[randomValues[i] % alphabet.length];
  }
  return result;
}
