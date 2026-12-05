import sharp from 'sharp';

export async function prepareCampaignImage(file: File, profile = false) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > 4 * 1024 * 1024) {
    throw new Error('Invalid campaign image.');
  }
  return sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24000000 })
    .rotate().resize(profile ? 256 : 1600, profile ? 256 : 1200, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
}

export async function readCampaignProfileImage(form: FormData) {
  const upload = form.get('profileImage');
  if (upload instanceof File && upload.size) return prepareCampaignImage(upload, true);
  return form.get('removeProfileImage') === 'yes' ? null : undefined;
}
