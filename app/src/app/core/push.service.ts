import { computed, inject, Injectable, signal } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthService } from './auth.service';
import { PUSH_TOPICS, PushTopic, VAPID_PUBLIC_KEY } from './push-config';
import { PushState, pushState, toggleTopic } from './push.logic';
import { SupabaseService } from './supabase.service';

/**
 * Os avisos no telemóvel. Cada telemóvel regista-se (uma subscrição guardada na base de dados) e o servidor envia-lhe
 * os avisos do outro. O iPhone só deixa pedir autorização a partir de um toque, por isso nada disto liga sozinho.
 */
@Injectable({ providedIn: 'root' })
export class PushService {
  private readonly swPush = inject(SwPush);
  private readonly supabase = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);

  /** Que assuntos este telemóvel recebe. */
  readonly topics = signal<PushTopic[]>([...PUSH_TOPICS]);
  readonly busy = signal(false);
  readonly failed = signal(false);
  private readonly subscribed = signal(false);
  private readonly permission = signal<NotificationPermission>(typeof Notification === 'undefined' ? 'default' : Notification.permission);

  readonly state = computed<PushState>(() =>
    pushState({
      serviceWorker: this.swPush.isEnabled,
      hasNotifications: typeof Notification !== 'undefined',
      permission: this.permission(),
      standalone: this.isStandalone(),
      ios: /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
      subscribed: this.subscribed(),
    }),
  );

  constructor() {
    if (!this.swPush.isEnabled) return;
    this.swPush.subscription.subscribe((sub) => {
      this.subscribed.set(!!sub);
      if (sub) void this.loadTopics(sub.endpoint);
    });
  }

  /** O botão "Ativar": pede autorização (tem de vir de um toque) e regista este telemóvel. */
  async enable(): Promise<void> {
    this.busy.set(true);
    this.failed.set(false);
    try {
      const sub = await this.swPush.requestSubscription({ serverPublicKey: VAPID_PUBLIC_KEY });
      this.permission.set(Notification.permission);
      const json = sub.toJSON();
      const { error } = await this.supabase.from('push_subscriptions').upsert(
        {
          user_id: this.auth.userId(),
          endpoint: sub.endpoint,
          p256dh: json.keys?.['p256dh'],
          auth: json.keys?.['auth'],
          topics: this.topics(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'endpoint' },
      );
      if (error) throw error;
    } catch {
      this.permission.set(typeof Notification === 'undefined' ? 'default' : Notification.permission);
      this.failed.set(Notification.permission !== 'denied');
    } finally {
      this.busy.set(false);
    }
  }

  /** O botão "Desligar": deixa de receber neste telemóvel. */
  async disable(): Promise<void> {
    this.busy.set(true);
    try {
      const sub = await this.currentSubscription();
      if (sub) await this.supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
      await this.swPush.unsubscribe();
    } catch {
      // Se não deu para apagar do servidor, o primeiro aviso que falhar (410) apaga-o.
    } finally {
      this.busy.set(false);
    }
  }

  async setTopic(topic: PushTopic, on: boolean): Promise<void> {
    const before = this.topics();
    const next = toggleTopic(before, topic, on);
    this.topics.set(next);
    const sub = await this.currentSubscription();
    if (!sub) return;
    const { error } = await this.supabase.from('push_subscriptions').update({ topics: next, updated_at: new Date().toISOString() }).eq('endpoint', sub.endpoint);
    if (error) this.topics.set(before);
  }

  private async loadTopics(endpoint: string): Promise<void> {
    const { data } = await this.supabase.from('push_subscriptions').select('topics').eq('endpoint', endpoint).maybeSingle<{ topics: PushTopic[] }>();
    if (data?.topics) this.topics.set(data.topics);
  }

  private currentSubscription(): Promise<PushSubscription | null> {
    return firstValueFrom(this.swPush.subscription.pipe(timeout(3000)), { defaultValue: null }).catch(() => null);
  }

  private isStandalone(): boolean {
    return (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches;
  }
}
