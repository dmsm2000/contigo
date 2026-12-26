import { LongPressDirective } from '../shared/long-press.directive';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import {
  ActionSheetController,
  IonContent,
  IonIcon,
  IonMenu,
  IonSplitPane,
  IonTabBar,
  IonTabButton,
  IonTabs,
  ToastController,
} from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import {
  add,
  calendar,
  home,
  map as mapIcon,
  people,
  airplaneOutline,
  checkboxOutline,
  calendarOutline,
  cameraOutline,
  cashOutline,
  heartOutline,
  homeOutline,
  leafOutline,
  imagesOutline,
  locationOutline,
  mapOutline,
  moonOutline,
  notificationsOutline,
  peopleOutline,
  ticketOutline,
} from 'ionicons/icons';
import { todayIso } from '../core/availability.logic';
import { upcomingMeetings } from '../core/meetings.logic';
import { MeetingsService } from '../core/meetings.service';
import { ProfileService } from '../core/profile.service';
import { isDone, isUpcoming } from '../core/trips.logic';
import { TripsService } from '../core/trips.service';
import { ThemeService } from '../core/theme.service';
import { VersionService } from '../core/version.service';
import { PushPromptComponent } from '../features/push/push-prompt.component';
import { TripFlowService } from '../features/trips/trip-flow.service';

interface NavItem {
  tab: string;
  icon: string;
  label: string;
}

@Component({
  selector: 'app-shell',
  imports: [
    LongPressDirective,
    IonSplitPane,
    IonMenu,
    IonContent,
    IonTabs,
    IonTabBar,
    IonTabButton,
    IonIcon,
    RouterLink,
    PushPromptComponent,
    TranslocoPipe,
  ],
  templateUrl: './shell.page.html',
  styleUrl: './shell.page.scss',
})
export class ShellPage {
  private readonly actionSheets = inject(ActionSheetController);
  private readonly toasts = inject(ToastController);
  private readonly transloco = inject(TranslocoService);
  private readonly profile = inject(ProfileService);
  private readonly flow = inject(TripFlowService);
  private readonly trips = inject(TripsService);
  private readonly meetings = inject(MeetingsService);
  protected readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly version = inject(VersionService);
  /** Há uma versão nova da app: um pontinho em "Nós", onde está o botão de atualizar. */
  protected readonly outdated = computed(() => this.version.status() === 'outdated');
  /** O item do menu lateral aceso: o ecrã de detalhe se houver ("/home/trips" → "trips"), senão o separador. */
  protected readonly activeNav = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.navOf(this.router.url)),
    ),
    { initialValue: this.navOf(this.router.url) },
  );

  /** O separador em que se está ("/us/vouchers" → "us"): o ícone dele aparece cheio. */
  protected readonly currentTab = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.tabOf(this.router.url)),
    ),
    { initialValue: this.tabOf(this.router.url) },
  );

  private tabOf(url: string): string {
    return url.split(/[?#]/)[0].split('/').filter(Boolean)[0] ?? 'home';
  }

  private navOf(url: string): string {
    const segments = url.split(/[?#]/)[0].split('/').filter(Boolean);
    return segments[1] ?? segments[0] ?? 'home';
  }

  protected readonly sideNav: NavItem[] = [
    { tab: 'home', icon: 'home-outline', label: 'nav.home' },
    { tab: 'map', icon: 'map-outline', label: 'nav.map' },
    { tab: 'trips', icon: 'images-outline', label: 'nav.trips' },
    { tab: 'wishlist', icon: 'heart-outline', label: 'nav.wishlist' },
    { tab: 'availability', icon: 'calendar-outline', label: 'nav.availability' },
    { tab: 'expenses', icon: 'cash-outline', label: 'nav.expenses' },
    { tab: 'house', icon: 'leaf-outline', label: 'house.title' },
    { tab: 'tasks', icon: 'checkbox-outline', label: 'nav.tasks' },
    { tab: 'vouchers', icon: 'ticket-outline', label: 'nav.vouchers' },
    { tab: 'activity', icon: 'notifications-outline', label: 'nav.activity' },
    { tab: 'us', icon: 'people-outline', label: 'nav.us' },
  ];

  constructor() {
    addIcons({
      add,
      calendar,
      home,
      map: mapIcon,
      people,
      airplaneOutline,
      checkboxOutline,
      ticketOutline,
      calendarOutline,
      cameraOutline,
      cashOutline,
      heartOutline,
      homeOutline,
      leafOutline,
      imagesOutline,
      locationOutline,
      mapOutline,
      moonOutline,
      notificationsOutline,
      peopleOutline,
    });
  }

  protected async openAdd(): Promise<void> {
    const t = (key: string) => this.transloco.translate(key);
    const sheet = await this.actionSheets.create({
      header: t('add.title'),
      buttons: [
        { text: t('add.meeting'), icon: 'heart-outline', handler: () => void this.flow.openMeeting() },
        { text: t('add.planTrip'), icon: 'airplane-outline', handler: () => void this.flow.openPlanTrip() },
        { text: t('add.pastTrip'), icon: 'images-outline', handler: () => void this.flow.openPastTrip() },
        { text: t('add.expense'), icon: 'cash-outline', handler: () => void this.addExpense() },
        { text: t('add.photo'), icon: 'camera-outline', handler: () => void this.addPhotos() },
        { text: t('add.place'), icon: 'location-outline', handler: () => void this.flow.openAddWish() },
        { text: t('add.task'), icon: 'checkbox-outline', handler: () => void this.flow.openTask() },
        { text: t('add.voucher'), icon: 'ticket-outline', handler: () => void this.flow.openVoucher() },
        { text: t('common.cancel'), role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  /** Só se gasta numa viagem ou num encontro que está a decorrer ou vem aí: sem nenhum, diz-se como começar. */
  private async addExpense(): Promise<void> {
    const today = todayIso();
    const open = this.trips.trips().some((trip) => !isDone(trip) && isUpcoming(trip, today)) || upcomingMeetings(this.meetings.items(), today).length > 0;
    if (open) return this.flow.openExpense();
    const toast = await this.toasts.create({
      message: this.transloco.translate('expenses.form.errors.noTrip'),
      duration: 2800,
      position: 'top',
    });
    await toast.present();
  }

  /** Sem nenhuma viagem não há onde pôr as fotos: diz-se como começar. */
  private async addPhotos(): Promise<void> {
    if (this.trips.trips().length) return this.flow.openAddPhotos();
    const toast = await this.toasts.create({
      message: this.transloco.translate('photos.noTrips'),
      duration: 2800,
      position: 'top',
    });
    await toast.present();
  }

  protected toggleTheme(): void {
    void this.profile.setTheme(this.theme.isDark() ? 'light' : 'dark');
  }

  /** A entrada escondida do modo Quarto: carregar sem largar no logótipo. */
  protected openRoom(): void {
    void this.router.navigateByUrl('/quarto');
  }
}
