import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { VersionService } from '../../core/version.service';

/** No Início, quando há uma versão nova: um cartão com o botão para atualizar. Só aparece enquanto houver. */
@Component({
  selector: 'app-update-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  template: `
    @if (v.status() === 'outdated') {
      <section class="banner" role="status">
        <span class="text">
          <strong>{{ 'version.bannerTitle' | transloco }}</strong>
          <small>{{ (v.notReady() ? 'version.notReady' : 'version.bannerText') | transloco: { version: v.newer()?.version } }}</small>
        </span>
        <button class="go" type="button" [disabled]="v.updating()" (click)="v.updateNow()">
          {{ (v.updating() ? 'version.updating' : 'version.update') | transloco }}
        </button>
      </section>
    }
  `,
  styles: `
    .banner {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 0 0 12px;
      padding: 12px 12px 12px 16px;
      border-radius: 20px;
      background: var(--tone-morning-bg);
      color: var(--tone-morning-tx);
      animation: drop 450ms var(--ct-ease) both;
    }
    .text {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
    strong {
      font-size: 14px;
    }
    small {
      font-size: 12px;
      opacity: 0.85;
    }
    .go {
      flex: none;
      min-height: 40px;
      padding: 0 16px;
      border: none;
      border-radius: 20px;
      background: var(--ct-btn, #c2306f);
      color: #fff;
      font: 700 14px var(--ion-font-family);
      cursor: pointer;
    }
    .go:disabled {
      opacity: 0.6;
    }
    @keyframes drop {
      from {
        opacity: 0;
        transform: translateY(-8px);
      }
      to {
        opacity: 1;
        transform: none;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .banner {
        animation: none;
      }
    }
  `,
})
export class UpdateBannerComponent {
  protected readonly v = inject(VersionService);
}
