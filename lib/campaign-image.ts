import sharp from 'sharp';

export async function prepareCampaignImage(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > 4 * 1024 * 1024) {
    throw new Error('Invalid campaign image.');
  }
  return sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24000000 })
    .rotate().resize(1600, 1200, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
}
