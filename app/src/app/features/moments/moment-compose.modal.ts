import { Component, Input, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonIcon, ModalController } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { closeOutline } from 'ionicons/icons';
import { cleanCaption, isVideoFile, MAX_MOMENT_CAPTION } from '../../core/moments.logic';
import { MomentsService } from '../../core/moments.service';
import { MomentError } from '../../core/moments.service';

/** Antes de partilhar: a foto em grande, uma legenda curta (opcional) e "Partilhar". Depois não se muda: só se apaga. */
@Component({
  selector: 'app-moment-compose',
  imports: [FormsModule, IonIcon, TranslocoPipe],
  template: `
    <div class="compose">
      @if (preview(); as url) {
        @if (isVideo) {
          <video class="photo" [src]="url" autoplay muted loop playsinline [attr.aria-label]="'moments.previewAlt' | transloco"></video>
        } @else {
          <img class="bg" [src]="url" alt="" aria-hidden="true" />
          <img class="photo" [src]="url" [alt]="'moments.previewAlt' | transloco" />
        }
      }
      <div class="shade" aria-hidden="true"></div>

      <header class="top">
        <button class="round" type="button" (click)="close()" [disabled]="busy()" [attr.aria-label]="'common.close' | transloco">
          <ion-icon name="close-outline" aria-hidden="true"></ion-icon>
        </button>
        <span class="hint">{{ 'moments.lasts' | transloco }}</span>
      </header>

      <form class="bottom" (ngSubmit)="share()" novalidate>
        <input
          class="caption"
          name="caption"
          type="text"
          autocomplete="off"
          enterkeyhint="send"
          [attr.maxlength]="max + 10"
          [placeholder]="'moments.captionPlaceholder' | transloco"
          [(ngModel)]="caption"
          (ngModelChange)="error.set(null)"
        />
        @if (error(); as key) {<p class="error" role="alert">{{ key | transloco: { max } }}</p>}
        <button class="ct-btn share" type="submit" [disabled]="busy()">
          {{ (busy() ? 'moments.sharing' : 'moments.share') | transloco }}@if (busy() && progress()) { {{ progress() }}% }
        </button>
      </form>
    </div>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
      background: #000;
      color: #fff;
    }
    .compose {
      position: relative;
      height: 100%;
      overflow: hidden;
    }
    .bg {
      position: absolute;
      inset: -40px;
      width: calc(100% + 80px);
      height: calc(100% + 80px);
      object-fit: cover;
      filter: blur(28px) brightness(0.55);
    }
    .photo {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    .shade {
      position: absolute;
      inset: 0;
      background:
        linear-gradient(to bottom, rgba(0, 0, 0, 0.5), transparent 22%),
        linear-gradient(to top, rgba(0, 0, 0, 0.7), transparent 40%);
      pointer-events: none;
    }
    .top {
      position: absolute;
      top: calc(12px + env(safe-area-inset-top));
      left: 12px;
      right: 12px;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .hint {
      font-size: 13px;
      opacity: 0.85;
    }
    .round {
      width: 44px;
      height: 44px;
      border: none;
      border-radius: 22px;
      background: rgba(0, 0, 0, 0.35);
      color: #fff;
      font-size: 24px;
      display: grid;
      place-items: center;
      cursor: pointer;
    }
    .bottom {
      position: absolute;
      left: 16px;
      right: 16px;
      bottom: calc(18px + env(safe-area-inset-bottom));
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .caption {
      width: 100%;
      min-height: 50px;
      padding: 0 18px;
      box-sizing: border-box;
      border: 1px solid rgba(255, 255, 255, 0.35);
      border-radius: 25px;
      background: rgba(0, 0, 0, 0.35);
      color: #fff;
      font: 500 16px var(--ion-font-family);
      outline: none;
    }
    .caption::placeholder {
      color: rgba(255, 255, 255, 0.7);
    }
    .error {
      margin: 0;
      font-size: 13px;
      color: #ffd0dc;
    }
    .share {
      width: 100%;
    }
  `,
})
export class MomentComposeModal implements OnInit, OnDestroy {
  @Input() file!: File;

  private readonly modalCtrl = inject(ModalController);
  private readonly moments = inject(MomentsService);

  protected readonly max = MAX_MOMENT_CAPTION;
  protected readonly preview = signal<string | null>(null);
  protected readonly busy = signal(false);
  /** Quanto já foi enviado, em percentagem (um vídeo pode demorar). */
  protected readonly progress = signal(0);
  protected readonly error = signal<string | null>(null);
  protected caption = '';
  protected isVideo = false;

  constructor() {
    addIcons({ closeOutline });
  }

  ngOnInit(): void {
    this.isVideo = isVideoFile(this.file);
    this.preview.set(URL.createObjectURL(this.file));
  }

  ngOnDestroy(): void {
    const url = this.preview();
    if (url) URL.revokeObjectURL(url);
  }

  protected close(): void {
    void this.modalCtrl.dismiss(null, 'cancel');
  }

  protected async share(): Promise<void> {
    if (this.busy()) return;
    const caption = cleanCaption(this.caption);
    if (caption === 'tooLong') {
      this.error.set('moments.errors.tooLong');
      return;
    }
    this.busy.set(true);
    this.progress.set(0);
    this.error.set(null);
    try {
      await this.moments.add(this.file, caption, (share) => this.progress.set(Math.round(share * 100)));
      await this.modalCtrl.dismiss(null, 'shared');
    } catch (error) {
      const reason = error instanceof MomentError ? error.reason : 'upload';
      const keys: Record<string, string> = {
        notImage: 'moments.errors.notImage',
        unsupported: this.isVideo ? 'moments.errors.videoUnsupported' : 'moments.errors.notImage',
        tooBig: 'moments.errors.tooBig',
        videoTooLong: 'moments.errors.videoTooLong',
        videoTooBig: 'moments.errors.videoTooBig',
      };
      this.error.set(keys[reason] ?? 'moments.errors.upload');
    } finally {
      this.busy.set(false);
    }
  }
}
