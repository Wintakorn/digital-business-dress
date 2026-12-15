function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ source: image, width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('เบราว์เซอร์เปิดไฟล์รูปนี้ไม่ได้ กรุณาใช้ไฟล์ JPG, PNG หรือ WebP'));
    };
    image.src = url;
  });
}

async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch {
      return loadImageElement(file);
    }
  }
  return loadImageElement(file);
}

export default async function compressImage(file, maxSize = 1600, quality = 0.8) {
  if (!file.type.startsWith('image/')) {
    throw new Error('ไฟล์ที่เลือกไม่ใช่รูปภาพ');
  }

  const image = await decodeImage(file);
  try {
    const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('เบราว์เซอร์ไม่สามารถเตรียมรูปภาพได้');
    context.drawImage(image.source, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error('แปลงรูปภาพไม่สำเร็จ กรุณาลองเลือกรูปอื่น'))),
        'image/jpeg',
        quality
      );
    });

    const supportedOriginal = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
    if (blob.size >= file.size && supportedOriginal) return file;

    const name = file.name.replace(/\.[^.]+$/, '') || 'evidence';
    return new File([blob], `${name}.jpg`, { type: 'image/jpeg' });
  } finally {
    image.close?.();
  }
}
