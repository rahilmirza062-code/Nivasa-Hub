/**
 * File Validation Utility for Nivasa Hub Direct Property Image Uploads
 *
 * Verifies file content using binary magic bytes inspection (signatures),
 * enforces file size constraints, validates allowed MIME types, and guards
 * against malicious executable or polyglot payloads.
 */

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

// Allowed image MIME types and extensions
const ALLOWED_TYPES = {
  jpeg: {
    mime: 'image/jpeg',
    extensions: ['jpg', 'jpeg'],
    canonicalExt: 'jpg'
  },
  png: {
    mime: 'image/png',
    extensions: ['png'],
    canonicalExt: 'png'
  },
  webp: {
    mime: 'image/webp',
    extensions: ['webp'],
    canonicalExt: 'webp'
  }
};

/**
 * Detects image format by checking buffer magic bytes.
 * Returns 'jpeg', 'png', 'webp', or null if signature is unsupported.
 *
 * @param {Buffer} buffer - File buffer
 * @returns {'jpeg' | 'png' | 'webp' | null}
 */
function detectImageFormat(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // 1. JPEG: FF D8 FF
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    return 'jpeg';
  }

  // 2. PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4E &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0D &&
    buffer[5] === 0x0A &&
    buffer[6] === 0x1A &&
    buffer[7] === 0x0A
  ) {
    return 'png';
  }

  // 3. WebP: RIFF (bytes 0-3) and WEBP (bytes 8-11)
  if (
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
  ) {
    return 'webp';
  }

  return null;
}

/**
 * Scans buffer for forbidden script tags or web executables.
 * Prevents HTML/SVG/PHP disguised files or polyglot attacks.
 *
 * @param {Buffer} buffer
 * @returns {boolean} True if malicious script content detected
 */
function containsScriptContent(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return false;

  // Inspect the first 2KB and last 1KB of the file
  const headLength = Math.min(buffer.length, 2048);
  const headText = buffer.subarray(0, headLength).toString('ascii').toLowerCase();

  const forbiddenPatterns = [
    '<script',
    '</script',
    '<?php',
    '<%',
    'javascript:',
    'vbscript:',
    '<svg',
    '<!doctype html',
    '<html'
  ];

  for (const pattern of forbiddenPatterns) {
    if (headText.includes(pattern)) {
      return true;
    }
  }

  if (buffer.length > 2048) {
    const tailStart = Math.max(0, buffer.length - 1024);
    const tailText = buffer.subarray(tailStart).toString('ascii').toLowerCase();
    for (const pattern of forbiddenPatterns) {
      if (tailText.includes(pattern)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Comprehensive image buffer validator.
 * Checks buffer presence, size limits, format signature, extension match,
 * and malicious script markers.
 *
 * @param {Buffer} buffer - File buffer from multer memoryStorage
 * @param {string} originalFilename - User-supplied original filename
 * @returns {{ isValid: boolean, error?: string, format?: string, mimeType?: string, ext?: string }}
 */
function validateImageBuffer(buffer, originalFilename = '') {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return {
      isValid: false,
      error: 'Empty or invalid file buffer received.'
    };
  }

  if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
    const sizeMb = (buffer.length / (1024 * 1024)).toFixed(2);
    return {
      isValid: false,
      error: `File size (${sizeMb} MB) exceeds maximum permitted limit of 5 MB.`
    };
  }

  const format = detectImageFormat(buffer);
  if (!format || !ALLOWED_TYPES[format]) {
    return {
      isValid: false,
      error: 'Unsupported file format. Only authentic JPEG, PNG, and WebP images are permitted.'
    };
  }

  if (containsScriptContent(buffer)) {
    return {
      isValid: false,
      error: 'File content rejected: executable or script content detected.'
    };
  }

  // Validate declared filename extension matches detected signature
  const dotIndex = originalFilename.lastIndexOf('.');
  const rawExt = dotIndex !== -1 ? originalFilename.substring(dotIndex + 1).toLowerCase() : '';
  const allowedExts = ALLOWED_TYPES[format].extensions;

  if (rawExt && !allowedExts.includes(rawExt)) {
    return {
      isValid: false,
      error: `File extension '.${rawExt}' does not match actual image format '${format}'. Expected: ${allowedExts.map(e => '.' + e).join(', ')}.`
    };
  }

  return {
    isValid: true,
    format,
    mimeType: ALLOWED_TYPES[format].mime,
    ext: ALLOWED_TYPES[format].canonicalExt
  };
}

module.exports = {
  MAX_IMAGE_SIZE_BYTES,
  ALLOWED_TYPES,
  detectImageFormat,
  containsScriptContent,
  validateImageBuffer
};
