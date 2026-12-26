import { Component, computed, ElementRef, inject, input, output, signal, viewChild, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonIcon } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { arrowUp, chatbubbleOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { cleanReply, MAX_REPLY, Moment, QUICK_REPLIES, repliesOf } from '../../core/moments.logic';
import { MomentsService } from '../../core/moments.service';

/**
 * A conversa de um momento, por cima da foto: as últimas respostas, emojis para responder com um toque e a caixa de texto.
 * Enquanto está aberta (`open`), o momento fica em pausa.
 */
@Component({
  selector: 'app-moment-replies',
  imports: [FormsModule, IonIcon, TranslocoPipe],
  template: `
    @if (thread().length) {
      <div class="thread" #list [class.is-open]="open()" (click)="opened.emit(true)">
        @for (reply of shown(); track reply.id) {
          <p class="bubble" [class.own]="reply.author === me()" [class.emoji]="quick.includes(reply.body)">{{ reply.body }}</p>
        }
      </div>
    }
    @if (open()) {
      <div class="quick">
        @for (emoji of quick; track emoji) {
          <button type="button" [disabled]="busy()" (click)="send(emoji)" [attr.aria-label]="('moments.replyWith' | transloco) + ' ' + emoji">{{ emoji }}</button>
        }
      </div>
    }
    @if (failed()) {
      <p class="failed" role="alert">{{ 'moments.errors.reply' | transloco }}</p>
    }
    <form class="row" (ngSubmit)="send(text)" novalidate>
      <input
        name="reply"
        type="text"
        autocomplete="off"
        enterkeyhint="send"
        [attr.maxlength]="max"
        [placeholder]="'moments.reply' | transloco"
        [attr.aria-label]="'moments.reply' | transloco"
        [(ngModel)]="text"
        (focus)="opened.emit(true)"
      />
      @if (open()) {
        <button class="send" type="submit" [disabled]="busy() || !text.trim()" [attr.aria-label]="'moments.send' | transloco">
          <ion-icon name="arrow-up" aria-hidden="true"></ion-icon>
        </button>
      }
    </form>
  `,
  styles: `
    :host {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .thread {
      display: flex;
      flex-direction: column;
      gap: 6px;
      cursor: pointer;
    }
    .thread.is-open {
      max-height: 34dvh;
      overflow-y: auto;
      touch-action: pan-y;
      overscroll-behavior: contain;
    }
    .bubble {
      align-self: flex-start;
      max-width: 82%;
      margin: 0;
      padding: 8px 14px;
      box-sizing: border-box;
      border-radius: 20px 20px 20px 6px;
      background: rgba(255, 255, 255, 0.92);
      color: #21150f;
      font-size: 15px;
      line-height: 1.35;
      overflow-wrap: anywhere;
      animation: reply-in 260ms var(--ct-ease) backwards;
    }
    .bubble.own {
      align-self: flex-end;
      border-radius: 20px 20px 6px 20px;
      background: #c43d2b;
      color: #fff;
    }
    .bubble.emoji {
      padding: 0 4px;
      background: none;
      font-size: 34px;
      line-height: 1.2;
    }
    @keyframes reply-in {
      from {
        opacity: 0;
        transform: translateY(10px) scale(0.92);
      }
    }
    .quick {
      display: flex;
      justify-content: space-between;
    }
    .quick button {
      width: 48px;
      height: 48px;
      padding: 0;
      border: none;
      background: none;
      font-size: 30px;
      cursor: pointer;
      transition: transform var(--ct-dur-fast) var(--ct-ease);
    }
    .quick button:active {
      transform: scale(1.3);
    }
    .row {
      position: relative;
      margin: 0;
    }
    input {
      width: 100%;
      height: 48px;
      padding: 0 52px 0 18px;
      box-sizing: border-box;
      border: 1px solid rgba(255, 255, 255, 0.45);
      border-radius: 24px;
      background: rgba(0, 0, 0, 0.4);
      color: #fff;
      font: 500 16px var(--ion-font-family);
      outline: none;
      user-select: text;
      -webkit-user-select: text;
    }
    input:focus {
      border-color: #fff;
    }
    input::placeholder {
      color: rgba(255, 255, 255, 0.8);
    }
    .send {
      position: absolute;
      top: 4px;
      right: 4px;
      width: 40px;
      height: 40px;
      border: none;
      border-radius: 20px;
      background: #c43d2b;
      color: #fff;
      font-size: 20px;
      display: grid;
      place-items: center;
      cursor: pointer;
    }
    .send:disabled {
      opacity: 0.5;
    }
    .failed {
      margin: 0;
      font-size: 13px;
      color: #ffd0dc;
    }
    @media (prefers-reduced-motion: reduce) {
      .bubble {
        animation: none;
      }
    }
  `,
})
export class MomentRepliesComponent {
  readonly moment = input.required<Moment>();
  readonly open = input(false);
  readonly opened = output<boolean>();

  private readonly moments = inject(MomentsService);
  protected readonly me = inject(AuthService).userId;
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');

  protected readonly quick = QUICK_REPLIES;
  protected readonly max = MAX_REPLY;
  protected text = '';
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);

  protected readonly thread = computed(() => repliesOf(this.moments.replies(), this.moment().id));
  /** Fechada, só as duas últimas, para não tapar a foto. */
  protected readonly shown = computed(() => (this.open() ? this.thread() : this.thread().slice(-2)));

  constructor() {
    addIcons({ arrowUp, chatbubbleOutline });
    // Estão à vista: ficam lidas, e a conversa aberta mostra sempre a última.
    effect(() => {
      const thread = this.thread();
      this.moments.markRepliesRead(this.moment().id, thread);
      const element = this.list()?.nativeElement;
      if (this.open() && element) setTimeout(() => element.scrollTo({ top: element.scrollHeight }));
    });
  }

  protected async send(raw: string): Promise<void> {
    const body = cleanReply(raw);
    if (!body || this.busy()) return;
    this.busy.set(true);
    this.failed.set(false);
    const typed = raw === this.text;
    try {
      await this.moments.reply(this.moment(), body);
      if (typed) this.text = '';
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
