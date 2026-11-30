import { effect, untracked, WritableSignal } from '@angular/core';

/**
 * A cada resposta errada (`wrong` sobe), abana o passo uma vez e, no fim, corre `after` (por exemplo, para limpar o que
 * se montou). Chama-se no construtor do passo.
 */
export function shakeWhenWrong(wrong: () => number, shaking: WritableSignal<boolean>, after?: () => void): void {
  effect(() => {
    if (wrong() <= 0) return;
    untracked(() => {
      shaking.set(false);
      requestAnimationFrame(() => shaking.set(true));
      setTimeout(() => {
        shaking.set(false);
        after?.();
      }, 650);
    });
  });
}
