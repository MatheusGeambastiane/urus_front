const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 20_000_000;
const MAX_IMAGE_SIDE = 8192;
const JPEG_QUALITIES = [0.92, 0.86, 0.78, 0.68];

const canvasToJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("Não foi possível preparar a foto para envio.")),
      "image/jpeg",
      quality,
    );
  });

export async function prepareCutPhoto(file: File): Promise<File> {
  const isHeic = /\.(heic|heif)$/i.test(file.name);
  if (!/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name) ||
      (!isHeic && !["image/jpeg", "image/jpg", "image/png", "image/webp", ""].includes(file.type))) {
    throw new Error(`${file.name}: selecione uma foto JPG, PNG, WebP ou HEIC.`);
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    if (isHeic) {
      try {
        const { heicTo } = await import("heic-to");
        const jpeg = await heicTo({ blob: file, type: "image/jpeg", quality: 0.92 });
        const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
        return prepareCutPhoto(new File([jpeg], name, { type: "image/jpeg", lastModified: file.lastModified }));
      } catch {
        // A API também aceita HEIC e o converte, caso o navegador não consiga abrir o arquivo.
        return file;
      }
    }
    throw new Error(`${file.name}: não foi possível abrir a imagem.`);
  }

  try {
    if (!isHeic && file.size <= MAX_UPLOAD_BYTES && bitmap.width * bitmap.height <= MAX_IMAGE_PIXELS) {
      return file;
    }

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Não foi possível preparar a foto para envio.");

    const initialScale = Math.min(
      1,
      Math.sqrt(MAX_IMAGE_PIXELS / (bitmap.width * bitmap.height)),
      MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height),
    );
    let scale = initialScale;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      canvas.width = Math.max(1, Math.floor(bitmap.width * scale));
      canvas.height = Math.max(1, Math.floor(bitmap.height * scale));
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      for (const quality of JPEG_QUALITIES) {
        const blob = await canvasToJpeg(canvas, quality);
        if (blob.size <= MAX_UPLOAD_BYTES) {
          const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
          return new File([blob], name, { type: "image/jpeg", lastModified: file.lastModified });
        }
      }
      scale *= 0.8;
    }

    throw new Error(`${file.name}: a foto ainda excede 5 MB após a compressão.`);
  } finally {
    bitmap.close();
  }
}
