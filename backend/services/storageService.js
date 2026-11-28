const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cloudinary = require('cloudinary').v2;

const hasCloudinary = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
);

if (hasCloudinary) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
}

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

/**
 * Upload a Base64 string (image or PDF document) to Cloudinary or Local Storage
 * @param {string} base64Str - The data URI or raw base64 string
 * @param {string} folder - Subfolder name (e.g., 'profiles', 'chat', 'reports')
 * @param {string} originalName - Optional original file name
 * @returns {Promise<string>} - Resolves with the public URL
 */
async function uploadFile(base64Str, folder = 'general', originalName = '') {
  if (!base64Str) {
    throw new Error('No file data provided');
  }

  // If it's already an HTTP URL, return as-is
  if (base64Str.startsWith('http://') || base64Str.startsWith('https://')) {
    return base64Str;
  }

  // Parse mime type and extension from data URI
  let mimeType = 'application/octet-stream';
  let ext = 'bin';
  let rawBase64 = base64Str;

  const match = base64Str.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-+.]+);base64,(.+)$/);
  if (match) {
    mimeType = match[1];
    rawBase64 = match[2];

    if (mimeType.includes('pdf')) ext = 'pdf';
    else if (mimeType.includes('jpeg') || mimeType.includes('jpg')) ext = 'jpg';
    else if (mimeType.includes('png')) ext = 'png';
    else if (mimeType.includes('webp')) ext = 'webp';
  }

  // 1. If Cloudinary is configured, use Cloudinary
  if (hasCloudinary) {
    try {
      const uploadResponse = await cloudinary.uploader.upload(base64Str, {
        folder: `lawwise/${folder}`,
        resource_type: ext === 'pdf' ? 'raw' : 'auto'
      });
      return uploadResponse.secure_url;
    } catch (err) {
      console.warn('Cloudinary upload error, falling back to local storage:', err.message);
    }
  }

  // 2. Local disk fallback
  const targetFolder = path.join(UPLOADS_DIR, folder);
  if (!fs.existsSync(targetFolder)) {
    fs.mkdirSync(targetFolder, { recursive: true });
  }

  const sanitizedBase = (originalName || 'file')
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 30);
  const randomSuffix = crypto.randomBytes(6).toString('hex');
  const filename = `${sanitizedBase}_${Date.now()}_${randomSuffix}.${ext}`;
  const filePath = path.join(targetFolder, filename);

  const buffer = Buffer.from(rawBase64, 'base64');
  await fs.promises.writeFile(filePath, buffer);

  // Return public path served by express.static
  return `/uploads/${folder}/${filename}`;
}

module.exports = { uploadFile };
