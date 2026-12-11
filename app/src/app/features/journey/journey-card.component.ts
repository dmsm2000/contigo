import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { IonIcon, ToastController } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { airplane, arrowUndoOutline, checkmark, home, location, navigate, timeOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { todayIso } from '../../core/availability.logic';
import {
  DELAY_STEPS,
  delayText,
  Journey,
  JourneyStage,
  JourneyTarget,
  landsByPlane,
  stageOf,
  targetsToday,
  zoneOfPlace,
} from '../../core/journey.logic';
import { JourneyError, JourneyService, JourneyStep } from '../../core/journey.service';
import { LanguageService } from '../../core/language.service';
import { MeetingsService } from '../../core/meetings.service';
import { ProfileService } from '../../core/profile.service';
import { TripPlanService } from '../../core/trip-plan.service';
import { isValidZone } from '../../core/timezone.logic';
import { TripsService } from '../../core/trips.service';

const LOCALES = { pt: 'pt-PT', es: 'es-ES', en: 'en-GB' } as const;

interface MineView {
  key: string;
  target: JourneyTarget;
  journey: Journey | null;
  stage: JourneyStage;
  /** O passo seguinte a dar. */
  next: JourneyStep | null;
  eta: string | null;
  delay: number;
}

interface TheirView {
  key: string;
  stage: JourneyStage;
  direction: 'out' | 'back';
  eta: string | null;
  delay: number;
}

/**
 * "A caminho", no Início: nos dias de ida e de volta, quem viaja avisa onde está (saí, aterrei, cheguei) e se vai
 * atrasado; o outro recebe um aviso em cada passo, e vê aqui onde o outro vai. Só aparece quando há o que dizer.
 */
@Component({
  selector: 'app-journey-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon, TranslocoPipe],
  template: `
    @for (view of mine(); track view.key) {
      <section class="journey ct-card" [attr.aria-label]="'journey.title' | transloco">
        <header class="j-head">
          <span class="j-label">
            <ion-icon [name]="view.target.direction === 'out' ? 'airplane' : 'home'" aria-hidden="true"></ion-icon>
            {{ (view.target.direction === 'out' ? 'journey.title' : 'journey.titleBack') | transloco }}
          </span>
          @if (view.eta) {
            <span class="j-eta">{{ 'journey.etaLabel' | transloco }} <strong>{{ view.eta }}</strong></span>
          }
        </header>

        <div class="steps" role="group">
          @for (step of steps; track step) {
            <button
              type="button"
              class="step"
              [class.done]="reached(view.stage, step)"
              [class.next]="view.next === step"
              [disabled]="busy() || reached(view.stage, step)"
              (click)="give(view.target, step)"
            >
              <ion-icon [name]="reached(view.stage, step) ? 'checkmark' : icons[step]" aria-hidden="true"></ion-icon>
              <span>{{ stepLabel(view.target, step) | transloco }}</span>
            </button>
          }
        </div>

        @if (view.stage === 'arrived') {
          <p class="j-done">{{ 'journey.done' | transloco }}</p>
        }
        <div class="actions">
          @if (view.stage !== 'arrived') {
            <button type="button" class="link-btn" [class.open]="lateFor() === view.key" [attr.aria-expanded]="lateFor() === view.key" (click)="toggleLate(view.key)">
              <ion-icon name="time-outline" aria-hidden="true"></ion-icon>
              {{ 'journey.late' | transloco }}
              @if (view.delay > 0) {
                <em>{{ delayText(view.delay) }}</em>
              }
            </button>
          }
          @if (view.stage !== 'idle') {
            <button type="button" class="link-btn undo" [disabled]="busy()" (click)="undo(view.target)">
              <ion-icon name="arrow-undo-outline" aria-hidden="true"></ion-icon>
              {{ 'journey.undo' | transloco: { step: (stepLabel(view.target, view.stage) | transloco) } }}
            </button>
          }
        </div>
        @if (view.stage !== 'arrived' && lateFor() === view.key) {
          <div class="chips" role="group" [attr.aria-label]="'journey.lateTitle' | transloco">
            @for (minutes of delaySteps; track minutes) {
              <button type="button" class="chip" [disabled]="busy()" (click)="late(view.target, minutes)">+{{ delayText(minutes) }}</button>
            }
            @if (view.delay > 0) {
              <button type="button" class="chip" [disabled]="busy()" (click)="onTime(view.target)">{{ 'journey.noDelay' | transloco }}</button>
            }
          </div>
        }
      </section>
    }

    @for (view of theirs(); track view.key) {
      <section class="journey their ct-card" aria-live="polite">
        <span class="t-icon" aria-hidden="true">
          <ion-icon [name]="view.stage === 'arrived' ? 'checkmark' : view.stage === 'landed' ? 'location' : 'navigate'"></ion-icon>
        </span>
        <span class="t-body">
          <strong>{{ theirText(view) }}</strong>
          @if (view.stage !== 'arrived' && (view.eta || view.delay > 0)) {
            <small>
              @if (view.eta) {
                {{ 'journey.partnerEta' | transloco: { time: view.eta } }}
              }
              @if (view.eta && view.delay > 0) {
                ·
              }
              @if (view.delay > 0) {
                {{ 'journey.partnerLate' | transloco: { delay: delayText(view.delay) } }}
              }
            </small>
          }
        </span>
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .journey {
      display: block;
      margin-top: 14px;
      padding: 14px 16px;
      border-radius: 28px;
      color: var(--ct-tx);
    }
    button {
      font: inherit;
      color: inherit;
      -webkit-tap-highlight-color: transparent;
    }
    .j-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 12px;
    }
    .j-label {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      font-weight: 700;
    }
    .j-label ion-icon {
      font-size: 19px;
      color: var(--ct-ac);
    }
    .j-eta {
      font-size: 12px;
      color: var(--ct-mu);
    }
    .j-eta strong {
      color: var(--ct-tx);
      font-size: 13px;
    }
    .steps {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }
    .step {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-height: 62px;
      padding: 8px 4px;
      border: 1.5px solid var(--ct-ln);
      border-radius: 18px;
      background: transparent;
      font-size: 12px;
      font-weight: 600;
      line-height: 1.15;
      text-align: center;
      cursor: pointer;
      transition: transform var(--ct-dur-fast, 120ms) var(--ct-ease), background 160ms, border-color 160ms;
    }
    .step ion-icon {
      font-size: 20px;
      color: var(--ct-mu);
    }
    .step:active:not(:disabled) {
      transform: scale(0.96);
    }
    .step.next {
      border-color: var(--ct-ac);
      background: var(--ct-ac);
      color: #fff;
    }
    .step.next ion-icon {
      color: #fff;
    }
    .step.done {
      border-color: transparent;
      background: var(--ct-acs);
      color: var(--ct-act);
      cursor: default;
    }
    .step.done ion-icon {
      color: var(--ct-act);
    }
    .step:disabled:not(.done) {
      opacity: 0.6;
    }
    .j-done {
      margin: 12px 0 0;
      font-size: 14px;
      font-weight: 600;
      text-align: center;
      color: var(--ct-act);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      column-gap: 12px;
      margin-top: 10px;
    }
    .link-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 32px;
      padding: 6px 4px;
      border: none;
      background: none;
      font-size: 13px;
      font-weight: 600;
      color: var(--ct-mu);
      cursor: pointer;
    }
    .link-btn em {
      font-style: normal;
      padding: 2px 8px;
      border-radius: 10px;
      background: var(--ct-acs);
      color: var(--ct-act);
      font-size: 12px;
    }
    .link-btn.open {
      color: var(--ct-tx);
    }
    .undo {
      margin-left: auto;
    }
    .chips {
      display: flex;
      gap: 8px;
      margin-top: 6px;
    }
    .chip {
      flex: 1;
      padding: 9px 0;
      border: 1.5px solid var(--ct-ln);
      border-radius: 14px;
      background: transparent;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .chip:active:not(:disabled) {
      background: var(--ct-acs);
    }
    .their {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
    }
    .t-icon {
      flex: none;
      width: 36px;
      height: 36px;
      border-radius: 18px;
      background: var(--ct-acs);
      color: var(--ct-act);
      display: grid;
      place-items: center;
      font-size: 19px;
    }
    .t-body {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .t-body strong {
      font-size: 14px;
    }
    .t-body small {
      font-size: 12px;
      color: var(--ct-mu);
    }
    @media (prefers-reduced-motion: reduce) {
      .step {
        transition: none;
      }
    }
  `,
})
export class JourneyCardComponent {
  private readonly journeys = inject(JourneyService);
  private readonly auth = inject(AuthService);
  private readonly profile = inject(ProfileService);
  private readonly trips = inject(TripsService);
  private readonly meetings = inject(MeetingsService);
  private readonly plan = inject(TripPlanService);
  private readonly language = inject(LanguageService).language;
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastController);

  protected readonly steps: readonly JourneyStep[] = ['departed', 'landed', 'arrived'];
  protected readonly icons: Record<JourneyStep, string> = { departed: 'airplane', landed: 'location', arrived: 'home' };
  protected readonly delaySteps = DELAY_STEPS;
  protected readonly delayText = delayText;
  protected readonly busy = signal(false);
  /** Qual dos cartões tem as opções de atraso abertas. */
  protected readonly lateFor = signal<string | null>(null);

  /** "Agora" (a cada meio minuto): o dia pode mudar com a app aberta. */
  private readonly now = signal(Date.now());

  constructor() {
    addIcons({ airplane, arrowUndoOutline, checkmark, home, location, navigate, timeOutline });
    if (typeof window !== 'undefined') setInterval(() => this.now.set(Date.now()), 30_000);
  }

  private readonly targets = computed(() =>
    targetsToday({
      trips: this.trips.trips(),
      meetings: this.meetings.items(),
      legsOf: (tripId) => this.plan.legsOf(tripId),
      today: todayIso(new Date(this.now())),
      home: this.profile.profile()?.home ?? null,
    }),
  );

  /** Os meus cartões. Num dia que é de ida e de volta, a volta só aparece depois de chegar. */
  protected readonly mine = computed<MineView[]>(() => {
    const me = this.auth.userId();
    if (!me || !this.journeys.loaded()) return [];
    const views = this.targets().map((target) => {
      const journey = this.journeys.mine(target);
      const stage = stageOf(journey);
      const delay = journey?.delayMin ?? 0;
      const eta = journey?.etaAt ? Date.parse(journey.etaAt) : target.plannedMs === null ? null : target.plannedMs + delay * 60_000;
      return {
        key: `${target.kind}:${target.id}:${target.direction}`,
        target,
        journey,
        stage,
        next: stage === 'idle' ? ('departed' as const) : stage === 'departed' ? ('landed' as const) : stage === 'landed' ? ('arrived' as const) : null,
        eta: target.direction === 'out' && eta !== null ? this.time(eta, target.zone) : null,
        delay,
      };
    });
    return views.filter((view) => {
      if (view.target.direction !== 'back' || view.stage !== 'idle') return true;
      const out = views.find((other) => other.target.kind === view.target.kind && other.target.id === view.target.id && other.target.direction === 'out');
      return !out || out.stage === 'arrived';
    });
  });

  /** O que o outro vai fazendo. */
  protected readonly theirs = computed<TheirView[]>(() =>
    this.journeys.partnerActive().map((journey) => ({
      key: journey.id,
      stage: stageOf(journey),
      direction: journey.direction,
      eta: journey.etaAt && journey.direction === 'out' ? this.time(Date.parse(journey.etaAt), this.zoneOf(journey)) : null,
      delay: journey.delayMin,
    })),
  );

  protected reached(stage: JourneyStage, step: JourneyStep): boolean {
    const order: JourneyStage[] = ['idle', 'departed', 'landed', 'arrived'];
    return order.indexOf(stage) >= order.indexOf(step);
  }

  protected stepLabel(target: JourneyTarget, step: JourneyStep | JourneyStage): string {
    const back = target.direction === 'back';
    if (step === 'departed') return back ? 'journey.departedBack' : 'journey.departed';
    if (step === 'landed') return landsByPlane(target.mode) ? 'journey.landed' : 'journey.landedStation';
    return back ? 'journey.arrivedBack' : 'journey.arrived';
  }

  protected theirText(view: TheirView): string {
    const name = this.profile.partner()?.name || this.transloco.translate('activity.theOther');
    const key =
      view.stage === 'arrived'
        ? view.direction === 'back' ? 'journey.partnerArrivedBack' : 'journey.partnerArrived'
        : view.stage === 'landed'
          ? 'journey.partnerLanded'
          : view.direction === 'back' ? 'journey.partnerBack' : 'journey.partnerOut';
    return this.transloco.translate(key, { name });
  }

  protected toggleLate(key: string): void {
    this.lateFor.set(this.lateFor() === key ? null : key);
  }

  protected async give(target: JourneyTarget, step: JourneyStep): Promise<void> {
    await this.run(() => this.journeys.step(target, step));
  }

  protected async undo(target: JourneyTarget): Promise<void> {
    await this.run(() => this.journeys.undo(target));
  }

  protected async onTime(target: JourneyTarget): Promise<void> {
    await this.run(async () => {
      await this.journeys.clearDelay(target);
      this.lateFor.set(null);
    });
  }

  protected async late(target: JourneyTarget, minutes: number): Promise<void> {
    await this.run(() => this.journeys.delay(target, minutes));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await action();
    } catch (error) {
      const key = error instanceof JourneyError && error.reason === 'offline' ? 'journey.offline' : 'journey.failed';
      const toast = await this.toasts.create({ message: this.transloco.translate(key), duration: 2800, position: 'top' });
      await toast.present();
    } finally {
      this.busy.set(false);
    }
  }

  private time(ms: number, zone: string | null): string {
    return new Intl.DateTimeFormat(LOCALES[this.language()], { hour: '2-digit', minute: '2-digit', ...(isValidZone(zone) ? { timeZone: zone } : {}) }).format(ms);
  }

  /** O fuso do destino de uma deslocação: o da chegada do roteiro (viagem) ou o da cidade do encontro. */
  private zoneOf(journey: Journey): string | null {
    if (journey.meetingId) {
      const meeting = this.meetings.byId(journey.meetingId);
      return meeting ? zoneOfPlace(meeting.place) : null;
    }
    const chosen = this.plan.legsOf(journey.tripId ?? '').find((leg) => leg.direction === 'out' && leg.chosen);
    return isValidZone(chosen?.toZone) ? chosen.toZone : null;
  }
}
