import { CommonModule } from '@angular/common';
import { Component, ElementRef, EventEmitter, HostListener, inject, Input, OnInit, Output, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { GatherlyNotification, NotificationService } from '../../../core/services/notification.service';
import { LanguageService } from '../../../core/services/language.service';
import { LanguageCode } from '../../../core/i18n/translations.types';
import { BreadcrumbComponent } from '../breadcrumb/breadcrumb.component';
import { IconComponent } from '../icon/icon.component';
import { LocalizedDatePipe } from '../../pipes/localized-date.pipe';

@Component({
  selector: 'app-dashboard-header',
  standalone: true,
  imports: [CommonModule, BreadcrumbComponent, IconComponent, LocalizedDatePipe],
  templateUrl: './dashboard-header.component.html',
  styleUrl: './dashboard-header.component.css'
})
export class DashboardHeaderComponent implements OnInit {
  @Input() title = 'Citizen Dashboard';
  @Output() menuToggle = new EventEmitter<void>();
  @ViewChild('notificationWrap') private notificationWrap?: ElementRef<HTMLElement>;

  notificationsOpen = false;
  notifications: GatherlyNotification[] = [];
  unreadCount = 0;
  selectedNotification?: GatherlyNotification;

  private readonly notificationService = inject(NotificationService);
  private readonly languageService = inject(LanguageService);
  private readonly router = inject(Router);

  ngOnInit(): void { this.refreshUnreadCount(); }

  get languageOptions() { return this.languageService.languageOptions; }
  get currentLanguageCode(): LanguageCode { return this.languageService.code; }
  get currentLanguageLabel(): string { return this.languageService.currentLabel; }

  @HostListener('document:click', ['$event'])
  handleDocumentClick(event: MouseEvent): void {
    if (!this.notificationsOpen) return;
    const target = event.target as Node | null;
    if (!this.notificationWrap?.nativeElement.contains(target)) this.notificationsOpen = false;
  }

  selectLanguage(code: LanguageCode, menu: HTMLElement): void {
    this.languageService.setLanguage(code);
    (menu as HTMLDetailsElement).open = false;
    this.notificationsOpen = false;
  }

  toggleNotifications(): void {
    this.notificationsOpen = !this.notificationsOpen;
    if (this.notificationsOpen) this.loadNotifications();
  }

  loadNotifications(): void {
    this.notificationService.getMyNotifications().subscribe({
      next: (notifications) => { this.notifications = notifications || []; this.unreadCount = this.notifications.filter((n) => !n.read).length; },
      error: () => { this.notifications = []; }
    });
  }

  refreshUnreadCount(): void {
    this.notificationService.getUnreadCount().subscribe({ next: (count) => this.unreadCount = count || 0, error: () => {} });
  }

  openNotification(notification: GatherlyNotification): void { this.selectedNotification = notification; }

  markRead(notification: GatherlyNotification, event?: Event): void {
    event?.stopPropagation();
    if (notification.read) return;
    this.notificationService.markAsRead(notification.id).subscribe({
      next: () => {
        notification.read = true;
        this.unreadCount = this.notifications.filter((n) => !n.read).length;
      }
    });
  }

  markReadFromPopup(): void {
    if (this.selectedNotification) this.markRead(this.selectedNotification);
  }

  openNotificationLink(notification: GatherlyNotification, event?: Event): void {
    event?.stopPropagation();
    const link = this.resolveNotificationLink(notification.link);
    if (!link) return;
    if (!notification.read) this.markRead(notification);
    this.notificationsOpen = false;
    this.selectedNotification = undefined;
    void this.router.navigateByUrl(link);
  }

  private resolveNotificationLink(link?: string): string | undefined {
    if (!link) return undefined;
    const current = this.router.url;
    if (link === '/citizen/reports' && current.startsWith('/user-organizer')) return '/user-organizer/reports';
    if (link === '/citizen/dashboard' && current.startsWith('/user-organizer')) return '/user-organizer/dashboard';
    if (link === '/citizen/dashboard' && current.startsWith('/organization')) return '/organization/dashboard';
    if (link === '/citizen/dashboard' && current.startsWith('/admin')) return '/admin/dashboard';
    return link;
  }

  closePopup(): void { this.selectedNotification = undefined; }
}

