export function normalizeSwishNumber(input: string) {
  const clean = input.trim().replace(/[\s()-]/g, '').replace(/^0046/, '+46').replace(/^07/, '+467');
  return /^\+467\d{8}$/.test(clean) ? clean : null;
}

export async function generateSwishQr(number: string, message: string) {
  const response = await fetch('https://mpc.getswish.net/qrg-swish/api/v1/prefilled', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      format: 'png', size: 300, payee: { value: number, editable: false },
      message: { value: message, editable: false },
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/png')) {
    throw new Error('Swish kunde inte skapa QR-koden.');
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > 200000 || Buffer.from(bytes.subarray(0, 8)).toString('hex') !== '89504e470d0a1a0a') {
    throw new Error('Swish returnerade en ogiltig PNG.');
  }
  return bytes;
}

export function swishAppLink(number: string, message: string) {
  const data = { payee: { value: number, editable: false }, message: { value: message, editable: false } };
  return 'swish://payment?data=' + encodeURIComponent(JSON.stringify(data));
}
