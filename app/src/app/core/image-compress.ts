// Prepara uma foto para guardar: roda-a como o telemóvel a tirou, reduz-a e comprime-a em JPEG.
// Só corre no browser (usa canvas), por isso não tem testes de unidade; a lógica das medidas está em photos.logic.ts.
import { CompressProfile, fitWithin, THUMB_SIDE, TRIP_PROFILE } from './photos.logic';

export interface Compressed {
  full: Blob;
  thumb: Blob;
  width: number;
  height: number;
}

/** O browser não conseguiu abrir a imagem (por exemplo, um HEIC num browser sem suporte). */
export class UnsupportedImageError extends Error {
  constructor() {
    super('Não foi possível abrir esta imagem.');
    this.name = 'UnsupportedImageError';
  }
}

interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

async function decode(file: File): Promise<Decoded> {
  // `from-image` aplica a rotação guardada na foto: sem isto, as fotos tiradas na vertical saíam deitadas.
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      // Cai para o método do <img>, que também aplica a rotação nos browsers atuais.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    await image.decode();
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new UnsupportedImageError();
  }
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new UnsupportedImageError())), 'image/jpeg', quality);
  });
}

/**
 * Desenha a imagem com o lado maior em `side` pixels. Reduzir uma foto de 12 MP de uma só vez dá serrilhado
 * (sobretudo no Safari): por isso reduz-se por metades, até ficar perto do tamanho final.
 */
function draw(decoded: Decoded, side: number): HTMLCanvasElement {
  const { width, height } = fitWithin(decoded.width, decoded.height, side);
  let source: CanvasImageSource = decoded.source;
  let sourceWidth = decoded.width;
  let sourceHeight = decoded.height;
  while (sourceWidth / 2 >= width && sourceHeight / 2 >= height) {
    const halfWidth = Math.round(sourceWidth / 2);
    const halfHeight = Math.round(sourceHeight / 2);
    const step = document.createElement('canvas');
    step.width = halfWidth;
    step.height = halfHeight;
    const stepContext = step.getContext('2d');
    if (!stepContext) throw new UnsupportedImageError();
    stepContext.imageSmoothingQuality = 'high';
    stepContext.drawImage(source, 0, 0, halfWidth, halfHeight);
    source = step;
    sourceWidth = halfWidth;
    sourceHeight = halfHeight;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new UnsupportedImageError();
  // O JPEG não tem transparência: um PNG com fundo transparente ficaria preto sem isto.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

export async function compressImage(file: File, profile: CompressProfile = TRIP_PROFILE): Promise<Compressed> {
  const decoded = await decode(file);
  try {
    const fullCanvas = draw(decoded, profile.side);
    let full = await toBlob(fullCanvas, profile.qualities[0]);
    // Se pesar mais do que o alvo, comprime-se mais, até ao limite da última qualidade.
    for (let step = 1; full.size > profile.targetBytes && step < profile.qualities.length; step++) {
      full = await toBlob(fullCanvas, profile.qualities[step]);
    }
    const thumb = await toBlob(draw(decoded, THUMB_SIDE), 0.75);
    return { full, thumb, width: fullCanvas.width, height: fullCanvas.height };
  } finally {
    decoded.release();
  }
}

/** Lado da foto de perfil: pequena, porque só aparece em círculos. */
export const AVATAR_SIDE = 320;

/** Recorta o centro em quadrado e reduz: a foto de perfil. */
export async function compressAvatar(file: File): Promise<Blob> {
  const decoded = await decode(file);
  try {
    const side = Math.min(decoded.width, decoded.height);
    const canvas = document.createElement('canvas');
    canvas.width = AVATAR_SIDE;
    canvas.height = AVATAR_SIDE;
    const context = canvas.getContext('2d');
    if (!context) throw new UnsupportedImageError();
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, AVATAR_SIDE, AVATAR_SIDE);
    context.imageSmoothingQuality = 'high';
    context.drawImage(
      decoded.source,
      (decoded.width - side) / 2,
      (decoded.height - side) / 2,
      side,
      side,
      0,
      0,
      AVATAR_SIDE,
      AVATAR_SIDE,
    );
    return await toBlob(canvas, 0.85);
  } finally {
    decoded.release();
  }
}
