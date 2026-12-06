import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, cameraOutline, chevronForwardOutline, eyeOutline } from 'ionicons/icons';
import { relativeTime } from '../../core/audit.logic';
import { AuthService } from '../../core/auth.service';
import { LanguageService } from '../../core/language.service';
import { lastExpiry, viewOf } from '../../core/moments.logic';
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
      <section class="moments" [attr.aria-label]="'moments.title' | transloco">
        <header class="head">
          <h2>{{ 'moments.title' | transloco }}</h2>
          <button class="plus" type="button" (click)="flow.share()" [attr.aria-label]="'moments.shareNew' | transloco">
            <ion-icon name="add" aria-hidden="true"></ion-icon>
          </button>
        </header>

        @if (moments.unseen().length && latestUnseen(); as latest) {
          <!-- Há momentos do outro por ver: a foto desfocada, para ser surpresa. -->
          <button class="square" type="button" (click)="flow.view(latest.createdBy)">
            @if (moments.thumbUrl(latest); as thumb) {
              <img class="blurred" [src]="thumb" alt="" aria-hidden="true" />
            }
            <span class="veil" aria-hidden="true"></span>
            @if (moments.unseen().length > 1) {
              <span class="count">{{ 'moments.newCount' | transloco: { count: moments.unseen().length } }}</span>
            }
            <span class="tap">
              <ion-icon name="eye-outline" aria-hidden="true"></ion-icon>
              {{ 'moments.tapToSee' | transloco }}
            </span>
            <span class="by">
              <app-avatar [userId]="latest.createdBy" [size]="34" />
              <span class="by-text">
                <strong>{{ nameOf(latest.createdBy) }}</strong>
                <small>{{ ago(latest.createdAt) }}</small>
              </span>
            </span>
          </button>
        } @else if (moments.active().length) {
          <!-- Já vi tudo: uma linha com as miniaturas e quando desaparecem. -->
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
          <button class="row empty" type="button" (click)="flow.share()">
            <span class="cam" aria-hidden="true"><ion-icon name="camera-outline"></ion-icon></span>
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
            <span>{{ 'moments.yours' | transloco: { count: moments.mine().length, seen: seenMine(), name: partnerName() } }}</span>
            <ion-icon class="chev" name="chevron-forward-outline" aria-hidden="true"></ion-icon>
          </button>
        }
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
      margin: 0 0 14px;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin: 2px 2px 8px;
    }
    h2 {
      margin: 0;
      font: 700 18px var(--ct-font-display);
      color: var(--ct-tx);
    }
    .plus {
      width: 38px;
      height: 38px;
      border: none;
      border-radius: 19px;
      background: var(--ct-acs);
      color: var(--ct-act);
      font-size: 22px;
      display: grid;
      place-items: center;
      cursor: pointer;
    }
    button {
      font: inherit;
      -webkit-tap-highlight-color: transparent;
    }
    .square {
      position: relative;
      display: block;
      width: 100%;
      aspect-ratio: 1;
      max-height: 380px;
      padding: 0;
      border: none;
      border-radius: 26px;
      overflow: hidden;
      background: #2a1d26;
      color: #fff;
      cursor: pointer;
      box-shadow: 0 0 0 2px var(--ct-ac), 0 10px 30px color-mix(in srgb, var(--ct-ac) 35%, transparent);
      animation: glow 2.6s ease-in-out infinite;
      transition: transform var(--ct-dur-fast, 120ms) var(--ct-ease);
    }
    .square:active {
      transform: scale(0.98);
    }
    .blurred {
      position: absolute;
      inset: -30px;
      width: calc(100% + 60px);
      height: calc(100% + 60px);
      object-fit: cover;
      /* Desfocada: só se vê a foto quando se abre. */
      filter: blur(26px) saturate(1.2);
    }
    .veil {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0.1) 45%, rgba(0, 0, 0, 0.25));
    }
    .count {
      position: absolute;
      top: 14px;
      right: 14px;
      padding: 5px 12px;
      border-radius: 14px;
      background: var(--ct-ac);
      font-size: 13px;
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
      padding: 10px 18px;
      border-radius: 22px;
      background: rgba(0, 0, 0, 0.35);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      font-size: 15px;
      font-weight: 600;
      white-space: nowrap;
    }
    .tap ion-icon {
      font-size: 20px;
    }
    .by {
      position: absolute;
      left: 16px;
      bottom: 14px;
      display: flex;
      align-items: center;
      gap: 10px;
      text-align: left;
    }
    .by-text {
      display: flex;
      flex-direction: column;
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
      min-height: 68px;
      padding: 12px 14px;
      border: none;
      border-radius: 22px;
      background: var(--ct-sf);
      color: var(--ct-tx);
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
      width: 42px;
      height: 42px;
      border-radius: 12px;
      object-fit: cover;
      border: 2px solid var(--ct-bg);
      margin-left: -12px;
    }
    .thumbs img:first-child {
      margin-left: 0;
    }
    .thumbs.small img {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      margin-left: -8px;
    }
    .cam {
      flex: none;
      width: 44px;
      height: 44px;
      border-radius: 14px;
      display: grid;
      place-items: center;
      background: var(--ct-acs);
      color: var(--ct-act);
      font-size: 22px;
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
      margin-top: 8px;
      padding: 6px 8px;
      border: none;
      border-radius: 14px;
      background: transparent;
      color: var(--ct-mu);
      font-size: 13px;
      text-align: left;
      cursor: pointer;
    }
    .mine span:not(.thumbs) {
      flex: 1;
    }
    @keyframes glow {
      50% {
        box-shadow: 0 0 0 2px var(--ct-ac), 0 10px 40px color-mix(in srgb, var(--ct-ac) 55%, transparent);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .square {
        animation: none;
      }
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
    addIcons({ add, cameraOutline, chevronForwardOutline, eyeOutline });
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
