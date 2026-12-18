import { Directive, ElementRef, inject, input, OnDestroy, output } from '@angular/core';

/** Carregar sem largar (por defeito 0,8 s). Não interfere com o toque normal nem com o deslizar da página. */
@Directive({
  selector: '[appLongPress]',
  host: {
    '(pointerdown)': 'start($event)',
    '(pointerup)': 'cancel()',
    '(pointercancel)': 'cancel()',
    '(pointerleave)': 'cancel()',
    '(pointermove)': 'move($event)',
    '(contextmenu)': 'held && $event.preventDefault()',
    style: '-webkit-user-select: none; user-select: none; -webkit-touch-callout: none',
  },
})
export class LongPressDirective implements OnDestroy {
  readonly appLongPress = output<void>();
  readonly holdMs = input(800);
  private readonly el = inject(ElementRef<HTMLElement>);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private origin: { x: number; y: number } | null = null;
  protected held = false;

  protected start(event: PointerEvent): void {
    this.cancel();
    this.held = false;
    this.origin = { x: event.clientX, y: event.clientY };
    this.timer = setTimeout(() => {
      this.held = true;
      this.timer = null;
      navigator.vibrate?.(15);
      this.appLongPress.emit();
    }, this.holdMs());
  }

  /** Se o dedo anda (a deslizar a página), não conta. */
  protected move(event: PointerEvent): void {
    if (this.origin && Math.hypot(event.clientX - this.origin.x, event.clientY - this.origin.y) > 10) this.cancel();
  }

  protected cancel(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.origin = null;
  }

  ngOnDestroy(): void {
    this.cancel();
    void this.el;
  }
}
