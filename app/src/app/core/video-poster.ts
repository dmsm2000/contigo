// Lê um vídeo no browser: quanto dura, o tamanho e a primeira imagem (para capa e para a pré-visualização desfocada).
// Só corre no browser (usa <video> e canvas), por isso não tem testes de unidade; os limites estão em moments.logic.ts.
import { THUMB_SIDE } from './photos.logic';

export interface VideoInfo {
  durationMs: number;
  width: number;
  height: number;
  /** A primeira imagem, em JPEG pequeno. */
  poster: Blob;
}

/** O browser não conseguiu abrir o vídeo. */
export class UnsupportedVideoError extends Error {
  constructor() {
    super('Não foi possível abrir este vídeo.');
    this.name = 'UnsupportedVideoError';
  }
}

function once(target: HTMLVideoElement, event: string, ms = 15_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new UnsupportedVideoError()), ms);
    target.addEventListener(event, () => { clearTimeout(timer); resolve(); }, { once: true });
    target.addEventListener('error', () => { clearTimeout(timer); reject(new UnsupportedVideoError()); }, { once: true });
  });
}

export async function readVideo(file: File): Promise<VideoInfo> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  // No iPhone, um vídeo só mostra imagens sem som e "inline".
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  try {
    await once(video, 'loadeddata');
    const durationMs = Math.round(video.duration * 1000);
    if (!Number.isFinite(durationMs) || durationMs <= 0) throw new UnsupportedVideoError();
    // Um pouco à frente do início (a primeira imagem às vezes é preta).
    video.currentTime = Math.min(0.15, video.duration / 2);
    await once(video, 'seeked');
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) throw new UnsupportedVideoError();
    const scale = Math.min(1, THUMB_SIDE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    const poster = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.7));
    if (!poster) throw new UnsupportedVideoError();
    return { durationMs, width, height, poster };
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
