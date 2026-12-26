// Lê um vídeo no browser: quanto dura, o tamanho e a primeira imagem (para capa e para a pré-visualização desfocada).
// Só corre no browser (usa <video> e canvas), por isso não tem testes de unidade; os limites estão em moments.logic.ts.
import { THUMB_SIDE } from './photos.logic';

export interface VideoInfo {
  durationMs: number;
  width: number;
  height: number;
  /** A primeira imagem, em JPEG pequeno (ou um fundo liso, se o telemóvel não a deu). */
  poster: Blob;
}

/** O browser não conseguiu abrir o vídeo. */
export class UnsupportedVideoError extends Error {
  constructor() {
    super('Não foi possível abrir este vídeo.');
    this.name = 'UnsupportedVideoError';
  }
}

function until(target: HTMLVideoElement, done: () => boolean, events: readonly string[], ms: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const check = () => done() && finish(resolve);
    const fail = () => finish(() => reject(new UnsupportedVideoError()));
    const timer = setTimeout(fail, ms);
    const finish = (then: () => void) => {
      clearTimeout(timer);
      events.forEach((event) => target.removeEventListener(event, check));
      target.removeEventListener('error', fail);
      then();
    };
    events.forEach((event) => target.addEventListener(event, check));
    target.addEventListener('error', fail);
    check();
  });
}

export async function readVideo(file: File): Promise<VideoInfo> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  // No iPhone, um vídeo só mostra imagens sem som e "inline".
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.preload = 'auto';
  // Tem de estar no documento: solto, o iPhone pode nunca ir buscar as imagens.
  video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none';
  video.src = url;
  document.body.appendChild(video);
  try {
    video.load();
    // A duração e o tamanho são obrigatórios; o iPhone dá-os sempre.
    await until(video, () => video.readyState >= 1, ['loadedmetadata', 'loadeddata'], 15_000);
    let duration = video.duration;
    // Um vídeo gravado por um browser pode não dizer quanto dura: ao saltar para o fim, fica a saber-se.
    if (duration === Infinity) {
      video.currentTime = 1e6;
      await until(video, () => Number.isFinite(video.duration), ['durationchange', 'timeupdate'], 8_000);
      duration = video.duration;
    }
    const durationMs = Math.round(duration * 1000);
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!Number.isFinite(durationMs) || durationMs <= 0 || !width || !height) throw new UnsupportedVideoError();
    const poster = await posterOf(video, duration).catch(() => plainPoster(width, height));
    return { durationMs, width, height, poster };
  } finally {
    video.remove();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

/** A primeira imagem. É um extra: se o telemóvel não a der (poupança de energia, por exemplo), o vídeo segue na mesma. */
async function posterOf(video: HTMLVideoElement, duration: number): Promise<Blob> {
  // O iPhone só vai buscar as imagens de um vídeo depois de ele começar a tocar.
  await Promise.race([video.play().catch(() => undefined), new Promise((resolve) => setTimeout(resolve, 2_000))]);
  video.pause();
  await until(video, () => video.readyState >= 2, ['loadeddata', 'canplay'], 5_000);
  // Um pouco à frente do início (a primeira imagem às vezes é preta).
  video.currentTime = Math.min(0.15, duration / 2);
  await until(video, () => !video.seeking && video.readyState >= 2, ['seeked', 'canplay'], 5_000);
  return draw(video.videoWidth, video.videoHeight, (context, w, h) => context.drawImage(video, 0, 0, w, h));
}

function plainPoster(width: number, height: number): Promise<Blob> {
  return draw(width, height, (context, w, h) => {
    const fill = context.createLinearGradient(0, 0, w, h);
    fill.addColorStop(0, '#5a2417');
    fill.addColorStop(1, '#ee6a4a');
    context.fillStyle = fill;
    context.fillRect(0, 0, w, h);
  });
}

async function draw(width: number, height: number, paint: (context: CanvasRenderingContext2D, w: number, h: number) => void): Promise<Blob> {
  const scale = Math.min(1, THUMB_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new UnsupportedVideoError();
  paint(context, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.7));
  if (!blob) throw new UnsupportedVideoError();
  return blob;
}
