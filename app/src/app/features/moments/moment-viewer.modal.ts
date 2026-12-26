import { Component, DestroyRef, ElementRef, HostListener, Input, OnInit, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { AlertController, IonIcon, ModalController } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { addOutline, closeOutline, eyeOutline, heart, heartOutline, trashOutline, volumeHighOutline, volumeMuteOutline } from 'ionicons/icons';
import { relativeTime } from '../../core/audit.logic';
import { AuthService } from '../../core/auth.service';
import { LanguageService } from '../../core/language.service';
import { Moment, timeLeft, viewOf } from '../../core/moments.logic';
import { MomentsService } from '../../core/moments.service';
import { ProfileService } from '../../core/profile.service';
import { SettingsService } from '../../core/settings.service';
import { tapAction } from '../../core/stories.logic';
import { AvatarComponent } from '../profile/avatar.component';
import { MomentRepliesComponent } from './moment-replies.component';
import { MomentsFlowService } from './moments-flow.service';

/** Um toque que dura mais do que isto é "segurar": pausa em vez de passar. */
const HOLD_MS = 220;

/**
 * Os momentos de uma pessoa, em ecrã inteiro, como as histórias: tocar à direita passa, à esquerda volta, segurar
 * pausa, deslizar para baixo fecha. Nos do outro há um coração; nos meus, quem viu, apagar e juntar outro.
 */
@Component({
  selector: 'app-moment-viewer',
  imports: [IonIcon, TranslocoPipe, AvatarComponent, MomentRepliesComponent],
  template: `
    @if (moment(); as current) {
      <div
        class="stories"
        [class.is-held]="paused()"
        (pointerdown)="pressStart($event)"
        (pointerup)="pressEnd($event)"
        (pointercancel)="pressCancel()"
        (pointerleave)="pressCancel()"
      >
        <div class="panel">
          <div class="media">
            @if (moments.thumbUrl(current); as thumb) {
              <img class="blur" [src]="thumb" alt="" aria-hidden="true" />
            }
            @if (moments.fullUrl(current); as full) {
              @for (key of [current.id]; track key) {
                @if (current.kind === 'video') {
                  <video
                    #vid
                    class="photo"
                    [src]="full"
                    playsinline
                    preload="auto"
                    [muted]="muted()"
                    [attr.aria-label]="current.caption ?? ('moments.videoAlt' | transloco)"
                    (playing)="loaded(current)"
                    (ended)="next()"
                    (error)="videoFailed.set(true)"
                  ></video>
                  @if (videoFailed()) {
                    <p class="no-video" role="alert">{{ 'moments.errors.videoPlay' | transloco }}</p>
                  }
                } @else {
                  <img class="photo" [src]="full" [alt]="current.caption ?? ('moments.alt' | transloco)" (load)="loaded(current)" (error)="ready.set(true)" />
                }
              }
            }
            <div class="shade" aria-hidden="true"></div>
          </div>

          <header class="top">
            <ol class="bars" aria-hidden="true">
              @for (item of list(); track item.id; let i = $index) {
                <li>
                  <span
                    class="fill"
                    [class.done]="i < index()"
                    [class.active]="i === index()"
                    [class.paused]="paused() || !ready()"
                    [style.animation-duration.ms]="item.kind === 'video' && item.durationMs ? item.durationMs : slideMs()"
                    (animationend)="item.kind === 'video' ? null : next()"
                  ></span>
                </li>
              }
            </ol>
            <div class="who">
              <app-avatar [userId]="authorId" [size]="34" />
              <span class="who-text">
                <strong>{{ authorName() }}</strong>
                <small>{{ ago() }} · {{ left() }}</small>
              </span>
              @if (current.kind === 'video') {
                <button class="round" type="button" (pointerdown)="$event.stopPropagation()" (pointerup)="$event.stopPropagation()" (click)="muted.set(!muted())" [attr.aria-label]="(muted() ? 'moments.unmute' : 'moments.mute') | transloco">
                  <ion-icon [name]="muted() ? 'volume-mute-outline' : 'volume-high-outline'" aria-hidden="true"></ion-icon>
                </button>
              }
              <button class="round" type="button" (pointerdown)="$event.stopPropagation()" (pointerup)="$event.stopPropagation()" (click)="close()" [attr.aria-label]="'common.close' | transloco">
                <ion-icon name="close-outline" aria-hidden="true"></ion-icon>
              </button>
            </div>
          </header>

          @if (current.caption; as caption) {
            <p class="caption">{{ caption }}</p>
          }

          <footer class="moment-foot" [class.is-mine]="mine()" [style.bottom.px]="keyboard()" (pointerdown)="$event.stopPropagation()" (pointerup)="$event.stopPropagation()">
            @if (moments.canReply()) {
              @for (key of [current.id]; track key) {
                <app-moment-replies [moment]="current" [open]="replying()" (opened)="replying.set($event)" />
              }
            }
            <div class="foot-row">
            @if (mine()) {
              <span class="seen">
                <ion-icon name="eye-outline" aria-hidden="true"></ion-icon>
                @if (partnerView(); as view) {
                  {{ 'moments.seenBy' | transloco: { name: partnerName(), time: clock(view.viewedAt) } }}
                  @if (view.lovedAt) { 💗 }
                } @else {
                  {{ 'moments.notSeen' | transloco }}
                }
              </span>
              <button class="act" type="button" (click)="remove(current)" [attr.aria-label]="'moments.delete' | transloco">
                <ion-icon name="trash-outline" aria-hidden="true"></ion-icon>
              </button>
              <button class="act" type="button" (click)="addAnother()" [attr.aria-label]="'moments.addAnother' | transloco">
                <ion-icon name="add-outline" aria-hidden="true"></ion-icon>
              </button>
            } @else {
              <button class="love" type="button" [class.on]="!!myView()?.lovedAt" [disabled]="!!myView()?.lovedAt" (click)="love(current)" [attr.aria-label]="'moments.love' | transloco">
                <ion-icon [name]="myView()?.lovedAt ? 'heart' : 'heart-outline'" aria-hidden="true"></ion-icon>
              </button>
            }
            </div>
          </footer>
        </div>
      </div>
    }
  `,
  styleUrls: ['../stories/stories.modal.scss'],
  styles: `
    .media .blur {
      position: absolute;
      inset: -40px;
      width: calc(100% + 80px);
      height: calc(100% + 80px);
      object-fit: cover;
      filter: blur(28px) brightness(0.55);
    }
    .media .photo {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
      animation: fade 300ms ease both;
    }
    @keyframes fade {
      from {
        opacity: 0;
      }
    }
    .moment-foot {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      display: flex;
      align-items: flex-end;
      justify-content: flex-end;
      gap: 8px;
      padding: 12px 16px calc(16px + env(safe-area-inset-bottom));
    }
    /* Nos meus, quem viu e os botões ficam por baixo da conversa. */
    .moment-foot.is-mine {
      flex-direction: column;
      align-items: stretch;
    }
    .foot-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .no-video {
      position: absolute;
      margin: 0;
      padding: 0 32px;
      text-align: center;
      font-size: 15px;
    }
    .seen {
      flex: 1;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 14px;
      color: rgba(255, 255, 255, 0.9);
    }
    .act,
    .love {
      width: 48px;
      height: 48px;
      border: none;
      border-radius: 24px;
      background: rgba(0, 0, 0, 0.35);
      color: #fff;
      font-size: 24px;
      display: grid;
      place-items: center;
      cursor: pointer;
    }
    .love {
      font-size: 27px;
    }
    .love.on {
      color: #ff6b9a;
      animation: pop 400ms cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    @keyframes pop {
      40% {
        transform: scale(1.3);
      }
    }
    /* A legenda fica debaixo do nome: em baixo é a conversa. */
    .caption {
      top: calc(82px + env(safe-area-inset-top));
      bottom: auto;
    }
  `,
})
export class MomentViewerModal implements OnInit {
  /** De quem são os momentos que se veem. */
  @Input() authorId = '';
  /** Que momentos, pela ordem em que se veem (fica como estava ao abrir), e por onde se começa. */
  @Input() ids: readonly string[] = [];
  @Input() startId = '';

  private readonly modalCtrl = inject(ModalController);
  private readonly alerts = inject(AlertController);
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService);
  private readonly profile = inject(ProfileService);
  private readonly auth = inject(AuthService);
  private readonly flow = inject(MomentsFlowService);
  protected readonly moments = inject(MomentsService);
  protected readonly slideMs = inject(SettingsService).storyMs;

  protected readonly index = signal(0);
  protected readonly held = signal(false);
  /** A responder: o momento espera. */
  protected readonly replying = signal(false);
  protected readonly paused = computed(() => this.held() || this.replying());
  protected readonly videoFailed = signal(false);
  /** Quanto o teclado tapa em baixo (no iPhone o ecrã não encolhe com ele). */
  protected readonly keyboard = signal(0);
  /** A foto grande já chegou? Até lá o tempo não corre. */
  protected readonly ready = signal(false);
  /** O som dos vídeos: ligado, a não ser que o telemóvel não deixe tocar com som sem um toque (aí começa sem som). */
  protected readonly muted = signal(false);
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('vid');
  private readonly now = signal(Date.now());
  private pressedAt = 0;
  private holdTimer: ReturnType<typeof setTimeout> | undefined;
  private start: { x: number; y: number } | null = null;

  protected readonly list = computed(() => {
    const active = new Map(this.moments.active().map((m) => [m.id, m]));
    return this.ids.flatMap((id) => active.get(id) ?? []);
  });
  protected readonly moment = computed(() => this.list()[Math.min(this.index(), this.list().length - 1)] ?? null);
  protected readonly mine = computed(() => this.authorId === this.auth.userId());
  protected readonly authorName = computed(() => this.profile.people().find((p) => p.id === this.authorId)?.name ?? '');
  protected readonly partnerName = computed(() => this.profile.partner()?.name || this.transloco.translate('activity.theOther'));
  protected readonly myView = computed(() => {
    const m = this.moment();
    return m ? viewOf(this.moments.views(), m.id, this.auth.userId()) : null;
  });
  protected readonly partnerView = computed(() => {
    const m = this.moment();
    const partner = this.profile.partner()?.id ?? null;
    return m && partner ? viewOf(this.moments.views(), m.id, partner) : null;
  });
  protected readonly ago = computed(() => {
    const m = this.moment();
    this.now();
    return m ? relativeTime(m.createdAt, this.language.language()) : '';
  });
  protected readonly left = computed(() => {
    const m = this.moment();
    if (!m) return '';
    const { h, m: min } = timeLeft(m.expiresAt, this.now());
    return h > 0
      ? this.transloco.translate('moments.leftHours', { h })
      : this.transloco.translate('moments.leftMinutes', { m: Math.max(1, min) });
  });

  constructor() {
    addIcons({ addOutline, closeOutline, eyeOutline, heart, heartOutline, trashOutline, volumeHighOutline, volumeMuteOutline });
    const viewport = window.visualViewport;
    if (viewport) {
      const measure = () => this.keyboard.set(Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)));
      viewport.addEventListener('resize', measure);
      viewport.addEventListener('scroll', measure);
      inject(DestroyRef).onDestroy(() => {
        viewport.removeEventListener('resize', measure);
        viewport.removeEventListener('scroll', measure);
      });
    }
    // Cada momento novo espera pela sua foto.
    effect(() => {
      this.index();
      untracked(() => {
        this.ready.set(false);
        this.videoFailed.set(false);
        this.replying.set(false);
      });
    });
    // Um vídeo começa a tocar quando aparece; se o telemóvel não o deixar tocar com som, começa sem som.
    effect(() => {
      const element = this.video()?.nativeElement;
      if (!element) return;
      untracked(() => {
        element.play().catch(() => {
          this.muted.set(true);
          element.muted = true;
          void element.play().catch(() => undefined);
        });
      });
    });
    // Segurar pausa também o vídeo.
    effect(() => {
      const element = this.video()?.nativeElement;
      const paused = this.paused();
      if (!element) return;
      if (paused) element.pause();
      else if (element.paused && !element.ended && this.ready()) void element.play().catch(() => undefined);
    });
    // Se o último momento desaparecer (apagado ou passaram as 24 h), fecha.
    effect(() => {
      if (this.moments.loaded() && !this.list().length) untracked(() => this.close());
    });
  }

  ngOnInit(): void {
    this.index.set(Math.max(0, this.list().findIndex((m) => m.id === this.startId)));
  }

  protected loaded(moment: Moment): void {
    this.ready.set(true);
    void this.moments.markViewed(moment);
  }

  protected clock(iso: string): string {
    return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
  }

  protected close(): void {
    void this.modalCtrl.dismiss();
  }

  protected next(): void {
    if (this.index() < this.list().length - 1) this.index.update((i) => i + 1);
    else this.close();
  }

  protected previous(): void {
    this.index.update((i) => Math.max(0, i - 1));
  }

  protected love(moment: Moment): void {
    try {
      if (typeof navigator.vibrate === 'function') navigator.vibrate(12);
    } catch {
      // Sem vibração: só a animação.
    }
    void this.moments.love(moment);
  }

  protected async remove(moment: Moment): Promise<void> {
    this.held.set(true);
    const t = (key: string) => this.transloco.translate(key);
    const alert = await this.alerts.create({
      header: t('moments.deleteTitle'),
      message: t('moments.deleteText'),
      buttons: [
        { text: t('moments.keep'), role: 'cancel' },
        {
          text: t('moments.delete'),
          role: 'destructive',
          handler: () => {
            void this.moments.remove(moment).then(() => this.index.update((i) => Math.max(0, Math.min(i, this.list().length - 1))));
          },
        },
      ],
    });
    await alert.present();
    await alert.onDidDismiss();
    this.held.set(false);
  }

  /** Juntar outro: fecha e abre a escolha (o toque ainda conta como gesto). */
  protected addAnother(): void {
    this.flow.share('ask');
    this.close();
  }

  protected pressStart(event: PointerEvent): void {
    this.start = { x: event.clientX, y: event.clientY };
    this.pressedAt = Date.now();
    clearTimeout(this.holdTimer);
    this.holdTimer = setTimeout(() => this.held.set(true), HOLD_MS);
  }

  protected pressEnd(event: PointerEvent): void {
    clearTimeout(this.holdTimer);
    const start = this.start;
    this.start = null;
    this.held.set(false);
    if (!start) return;
    // A responder, tocar na foto só fecha a conversa.
    if (this.replying()) return this.stopReplying();
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (dy > 90 && Math.abs(dx) < 80) return this.close();
    if (Date.now() - this.pressedAt >= HOLD_MS || Math.hypot(dx, dy) > 20) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (tapAction(event.clientX - rect.left, rect.width) === 'previous') this.previous();
    else this.next();
  }

  private stopReplying(): void {
    (document.activeElement as HTMLElement | null)?.blur();
    this.replying.set(false);
  }

  protected pressCancel(): void {
    clearTimeout(this.holdTimer);
    this.start = null;
    this.held.set(false);
  }

  @HostListener('document:keydown', ['$event'])
  protected onKey(event: KeyboardEvent): void {
    if (this.replying()) {
      if (event.key === 'Escape') this.stopReplying();
      return;
    }
    if (event.key === 'ArrowRight') this.next();
    else if (event.key === 'ArrowLeft') this.previous();
    else if (event.key === 'Escape') this.close();
  }
}
