// crop to a centred square and shrink, so only a few KB are sent
export async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 128, 128);
    let q = 0.85, data = c.toDataURL('image/jpeg', q);
    while (data.length > 23000 && q > 0.3) data = c.toDataURL('image/jpeg', (q -= 0.15));
    return data;
  } finally { URL.revokeObjectURL(url); }
}
