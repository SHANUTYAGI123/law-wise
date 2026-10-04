const crypto = require('crypto');
const { supabase } = require('../lib/supabase');

const BUCKET_NAME = 'lawwise';
let bucketInitialized = false;

/**
 * Ensures the public storage bucket exists in Supabase
 */
async function ensureBucket() {
  if (bucketInitialized) return;
  try {
    const { data: buckets } = await supabase.storage.listBuckets();
    const exists = buckets && buckets.some(b => b.name === BUCKET_NAME);
    if (!exists) {
      await supabase.storage.createBucket(BUCKET_NAME, {
        public: true,
        fileSizeLimit: 20 * 1024 * 1024 // 20 MB
      });
      console.log(`📦 Created Supabase storage bucket '${BUCKET_NAME}'`);
    }
    bucketInitialized = true;
  } catch (err) {
    // If not permitted via anon key or already exists, continue silently
    bucketInitialized = true;
  }
}

/**
 * Upload a Base64 string (image or PDF document) to Supabase Storage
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

  await ensureBucket();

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
    else if (mimeType.includes('svg')) ext = 'svg';
  } else if (originalName && originalName.includes('.')) {
    ext = originalName.split('.').pop().toLowerCase();
    if (ext === 'pdf') mimeType = 'application/pdf';
    else if (['jpg', 'jpeg'].includes(ext)) mimeType = 'image/jpeg';
    else if (ext === 'png') mimeType = 'image/png';
  }

  const fileBuffer = Buffer.from(rawBase64, 'base64');
  const uniqueId = crypto.randomBytes(8).toString('hex');
  const safeName = originalName 
    ? originalName.replace(/[^a-zA-Z0-9.-]/g, '_')
    : `${uniqueId}.${ext}`;
  const filePath = `${folder}/${Date.now()}_${safeName}`;

  try {
    const { error: uploadError } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, fileBuffer, {
        contentType: mimeType,
        upsert: true
      });

    if (uploadError) {
      console.warn(`Supabase Storage upload warning: ${uploadError.message}. Using fallback storage.`);
      // If storage upload fails before keys are activated, return data URI fallback so app doesn't break
      return base64Str.length < 500000 ? base64Str : '';
    }

    const { data: publicUrlData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath);

    return publicUrlData?.publicUrl || '';
  } catch (error) {
    console.error('Storage upload error:', error.message);
    return base64Str.length < 500000 ? base64Str : '';
  }
}

module.exports = {
  uploadFile,
  BUCKET_NAME
};
