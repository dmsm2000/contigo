import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { camera, cameraOutline, chevronForwardOutline, eyeOutline, imagesOutline, play } from 'ionicons/icons';
import { relativeTime } from '../../core/audit.logic';
import { AuthService } from '../../core/auth.service';
import { LanguageService } from '../../core/language.service';
import { formatClip, lastExpiry, viewOf } from '../../core/moments.logic';
import { MomentsService } from '../../core/moments.service';
import { ProfileService } from '../../core/profile.service';
import { AvatarComponent } from '../profile/avatar.component';
import { MomentsFlowService } from './moments-flow.service';

/**
 * Os momentos no Início. Com momentos do outro por ver, um quadrado com a foto desfocada ("Toca para ver"); com tudo
 * visto, uma linha com as miniaturas; sem nada, um convite para partilhar. Em todos, o "+" para partilhar um.
 */
@Component({
  selector: 'app-moments-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon, TranslocoPipe, AvatarComponent],
  template: `
    @if (moments.loaded()) {
      <section class="moments ct-card" [attr.aria-label]="'moments.title' | transloco">
        <header class="m-head">
          <span class="m-label"><ion-icon name="camera-outline" aria-hidden="true"></ion-icon>{{ 'moments.title' | transloco }}</span>
          @if (moments.unseen().length > 1) {
            <span class="m-count">{{ 'moments.newCount' | transloco: { count: moments.unseen().length } }}</span>
          }
          <button class="plus soft" type="button" (click)="flow.share('library')" [attr.aria-label]="'moments.fromLibrary' | transloco">
            <ion-icon name="images-outline" aria-hidden="true"></ion-icon>
          </button>
          <button class="plus" type="button" (click)="flow.share('camera')" [attr.aria-label]="'moments.takePhoto' | transloco">
            <ion-icon name="camera" aria-hidden="true"></ion-icon>
          </button>
        </header>

        @if (moments.unseen().length && latestUnseen(); as latest) {
          <!-- Há momentos do outro por ver: a foto desfocada, para ser surpresa. -->
          <button class="preview" type="button" (click)="flow.view(latest.createdBy)">
            @if (moments.thumbUrl(latest); as thumb) {
              <img class="blurred" [src]="thumb" alt="" aria-hidden="true" />
            }
            <span class="veil" aria-hidden="true"></span>
            @if (latest.kind === 'video' && latest.durationMs) {
              <span class="clip"><ion-icon name="play" aria-hidden="true"></ion-icon>{{ clip(latest.durationMs) }}</span>
            }
            <span class="tap">
              <ion-icon name="eye-outline" aria-hidden="true"></ion-icon>
              {{ 'moments.tapToSee' | transloco }}
            </span>
            <span class="by">
              <app-avatar [userId]="latest.createdBy" [size]="30" />
              <span class="by-text">
                <strong>{{ nameOf(latest.createdBy) }}</strong>
                <small>{{ ago(latest.createdAt) }}</small>
              </span>
            </span>
          </button>
        } @else if (moments.active().length) {
          <!-- Já vi tudo: as miniaturas e quando desaparecem. -->
          <button class="row" type="button" (click)="openAny()">
            <span class="thumbs" aria-hidden="true">
              @for (m of shownThumbs(); track m.id) {
                @if (moments.thumbUrl(m); as thumb) {
                  <img [src]="thumb" alt="" />
                }
              }
            </span>
            <span class="row-text">
              <strong>{{ 'moments.allSeen' | transloco }}</strong>
              <small>{{ 'moments.lastGoes' | transloco: { time: lastGoes() } }}</small>
            </span>
            <ion-icon class="chev" name="chevron-forward-outline" aria-hidden="true"></ion-icon>
          </button>
        } @else {
          <!-- Ainda não há momentos de ninguém. -->
          <button class="row" type="button" (click)="flow.share('camera')">
            <span class="row-text">
              <strong>{{ 'moments.emptyTitle' | transloco }}</strong>
              <small>{{ 'moments.emptyText' | transloco }}</small>
            </span>
          </button>
        }

        @if (moments.mine().length) {
          <!-- Os meus, em pequeno, com quantos já foram vistos. -->
          <button class="mine" type="button" (click)="flow.view(me()!)">
            <span class="thumbs small" aria-hidden="true">
              @for (m of moments.mine().slice(-3); track m.id) {
                @if (moments.thumbUrl(m); as thumb) {
                  <img [src]="thumb" alt="" />
                }
              }
            </span>
            <span class="mine-text">{{ 'moments.yours' | transloco: { count: moments.mine().length, seen: seenMine(), name: partnerName() } }}</span>
            <ion-icon class="chev" name="chevron-forward-outline" aria-hidden="true"></ion-icon>
          </button>
        }
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    /* Um cartão como os outros do Início (Cebola, Vales): o título e o "+" lá dentro. */
    .moments {
      display: block;
      margin-top: 14px;
      padding: 14px 16px 14px;
      border-radius: 28px;
      color: var(--ct-tx);
    }
    button {
      font: inherit;
      color: inherit;
      -webkit-tap-highlight-color: transparent;
    }
    .m-head {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 10px;
    }
    .m-label {
      flex: 1;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      font-weight: 700;
    }
    .m-label ion-icon {
      font-size: 19px;
      color: var(--ct-ac);
    }
    .m-count {
      padding: 3px 10px;
      border-radius: 12px;
      background: var(--ct-ac);
      color: #fff;
      font-size: 12px;
      font-weight: 700;
    }
    /* A câmara é o botão principal; a galeria fica ao lado, mais discreta. */
    .plus {
      width: 36px;
      height: 36px;
      border: none;
      border-radius: 18px;
      background: var(--ct-ac);
      color: #fff;
      font-size: 18px;
      display: grid;
      place-items: center;
      cursor: pointer;
    }
    .plus.soft {
      background: var(--ct-acs);
      color: var(--ct-act);
    }
    .preview {
      position: relative;
      display: block;
      width: 100%;
      aspect-ratio: 16 / 10;
      padding: 0;
      border: none;
      border-radius: 20px;
      overflow: hidden;
      background: #2a1d26;
      color: #fff;
      cursor: pointer;
      transition: transform var(--ct-dur-fast, 120ms) var(--ct-ease);
    }
    .preview:active {
      transform: scale(0.98);
    }
    .blurred {
      position: absolute;
      inset: -30px;
      width: calc(100% + 60px);
      height: calc(100% + 60px);
      object-fit: cover;
      /* Desfocada: só se vê a foto quando se abre. */
      filter: blur(24px) saturate(1.2);
    }
    .veil {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0.05) 50%, rgba(0, 0, 0, 0.15));
    }
    .clip {
      position: absolute;
      top: 12px;
      right: 12px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 10px;
      border-radius: 12px;
      background: rgba(0, 0, 0, 0.45);
      font-size: 12px;
      font-weight: 700;
    }
    .tap {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 9px 16px;
      border-radius: 20px;
      background: rgba(0, 0, 0, 0.35);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      font-size: 14px;
      font-weight: 600;
      white-space: nowrap;
    }
    .tap ion-icon {
      font-size: 18px;
    }
    .by {
      position: absolute;
      left: 14px;
      bottom: 12px;
      display: flex;
      align-items: center;
      gap: 8px;
      text-align: left;
    }
    .by-text {
      display: flex;
      flex-direction: column;
      line-height: 1.2;
    }
    .by-text strong {
      font-size: 14px;
    }
    .by-text small {
      font-size: 12px;
      opacity: 0.85;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      padding: 2px 0;
      border: none;
      background: none;
      text-align: left;
      cursor: pointer;
    }
    .row-text {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
    .row-text strong {
      font-size: 15px;
    }
    .row-text small {
      font-size: 13px;
      color: var(--ct-mu);
    }
    .thumbs {
      display: flex;
      flex: none;
    }
    .thumbs img {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      object-fit: cover;
      border: 2px solid var(--ct-sf);
      margin-left: -12px;
    }
    .thumbs img:first-child {
      margin-left: 0;
    }
    .thumbs.small img {
      width: 26px;
      height: 26px;
      border-radius: 8px;
      margin-left: -8px;
    }
    .chev {
      color: var(--ct-mu);
      font-size: 18px;
    }
    .mine {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      margin-top: 12px;
      padding: 10px 0 0;
      border: none;
      border-top: 1px solid var(--ct-ln);
      background: none;
      color: var(--ct-mu);
      font-size: 13px;
      text-align: left;
      cursor: pointer;
    }
    .mine-text {
      flex: 1;
    }
  `,
})
export class MomentsCardComponent {
  protected readonly moments = inject(MomentsService);
  protected readonly flow = inject(MomentsFlowService);
  private readonly auth = inject(AuthService);
  private readonly profile = inject(ProfileService);
  private readonly language = inject(LanguageService);
  private readonly now = signal(Date.now());

  constructor() {
    addIcons({ camera, cameraOutline, chevronForwardOutline, eyeOutline, imagesOutline, play });
    setInterval(() => this.now.set(Date.now()), 60_000);
  }

  protected readonly me = this.auth.userId;
  protected readonly partnerName = computed(() => this.profile.partner()?.name ?? '');
  protected readonly latestUnseen = computed(() => this.moments.unseen().at(-1) ?? null);
  /** As miniaturas da linha "já viste tudo": primeiro as do outro, depois as minhas (até 4). */
  protected readonly shownThumbs = computed(() => [...this.moments.theirs(), ...this.moments.mine()].slice(-4));
  protected readonly lastGoes = computed(() => {
    const at = lastExpiry(this.moments.active());
    return at ? new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date(at)) : '';
  });
  /** Quantos dos meus o outro já viu. */
  protected readonly seenMine = computed(() => {
    const partner = this.profile.partner()?.id ?? null;
    return this.moments.mine().filter((m) => viewOf(this.moments.views(), m.id, partner)).length;
  });

  protected clip(ms: number): string {
    return formatClip(ms);
  }

  protected nameOf(userId: string): string {
    return this.profile.people().find((p) => p.id === userId)?.name ?? '';
  }

  protected ago(iso: string): string {
    this.now();
    return relativeTime(iso, this.language.language());
  }

  /** Abre os do outro, se houver; senão, os meus. */
  protected openAny(): void {
    const theirs = this.moments.theirs()[0];
    void this.flow.view(theirs ? theirs.createdBy : (this.me() ?? ''));
  }
}
