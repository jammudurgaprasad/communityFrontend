import { Component, ElementRef, HostListener, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { LanguageService } from '../../../core/services/language.service';
import { LanguageCode } from '../../../core/i18n/translations.types';
import { dashboardRoute } from '../../../core/constants/app.constants';
import { BreadcrumbComponent } from '../breadcrumb/breadcrumb.component';
import { IconComponent } from '../icon/icon.component';
import { MhPincode, PincodeService } from '../../../core/services/pincode.service';

export type DropdownType = 'location' | 'discover' | 'about' | 'language' | 'account' | null;

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RouterLinkActive, BreadcrumbComponent, IconComponent],
  templateUrl: './header.component.html',
  styleUrl: './header.component.css'
})
export class HeaderComponent implements OnInit, OnDestroy {
  mobileMenuOpen = false;
  activeDropdown: DropdownType = null;
  pincodes: MhPincode[] = [];
  pincodeInput = '';
  pincodeError = '';
  isLoadingPincode = false;

  private readonly elementRef = inject(ElementRef);
  private readonly authService = inject(AuthService);
  private readonly languageService = inject(LanguageService);
  readonly pincodeService = inject(PincodeService);
  private readonly router = inject(Router);
  private readonly routerSubscription: Subscription;

  constructor() {
    this.routerSubscription = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(() => {
        this.closeMobileMenu();
        this.closeAllDropdowns();
      });
  }

  ngOnInit(): void {
    this.pincodeService.getMhPincodes().subscribe({
      next: (items) => {
        this.pincodes = items || [];
        this.applyDefaultPincodeFromProfile();
      },
      error: () => {
        this.pincodes = [];
        this.applyDefaultPincodeFromProfile();
      }
    });
  }

  private applyDefaultPincodeFromProfile(): void {
    if (!this.isLoggedIn || this.pincodeService.selectedPincode) return;
    this.authService.getSessionProfile().subscribe({
      next: (profile: any) => {
        const pincode = profile?.pincode || profile?.user?.pincode || profile?.organization?.pincode;
        if (pincode && !this.pincodeService.selectedPincode) {
          const pin = String(pincode).trim();
          const match = this.pincodes.find((item) => String(item.pincode).trim() === pin);
          this.pincodeService.setPincode(pin, match?.area || '');
        }
      },
      error: () => {}
    });
  }

  get displayLocation(): string {
    const area = this.pincodeService.selectedArea();
    if (area) return area;
    const pin = this.pincodeService.selectedPincode;
    if (pin) return `PIN: ${pin}`;
    return 'Mumbai, Maharashtra';
  }

  get isLocationCustom(): boolean {
    return !!(this.pincodeService.selectedArea() || this.pincodeService.selectedPincode);
  }

  get selectedArea(): string {
    return this.pincodeService.selectedArea();
  }

  toggleDropdown(type: DropdownType, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    if (type === 'location' && this.activeDropdown !== 'location') {
      this.pincodeError = '';
      this.pincodeInput = this.pincodeService.selectedPincode || '';
    }
    this.activeDropdown = this.activeDropdown === type ? null : type;
  }

  closeAllDropdowns(): void {
    this.activeDropdown = null;
    this.pincodeError = '';
  }

  selectCity(city: string): void {
    this.pincodeService.setPincode('', city);
    this.closeAllDropdowns();
  }

  applyPincode(): void {
    const pin = (this.pincodeInput || '').trim();
    if (!/^\d{6}$/.test(pin)) {
      this.pincodeError = 'Please enter a valid 6-digit pincode.';
      return;
    }
    this.isLoadingPincode = true;
    this.pincodeError = '';
    this.pincodeService.lookupCity(pin).subscribe({
      next: (city) => {
        this.isLoadingPincode = false;
        if (city) {
          this.pincodeService.setPincode(pin, city);
          this.pincodeInput = '';
          this.pincodeError = '';
          this.closeAllDropdowns();
        } else {
          this.pincodeError = 'Pincode not found. Please enter a valid Maharashtra pincode.';
        }
      },
      error: () => {
        this.isLoadingPincode = false;
        this.pincodeError = 'Could not verify pincode. Please try again.';
      }
    });
  }

  clearPincode(): void {
    this.pincodeService.clear();
    this.pincodeInput = '';
    this.pincodeError = '';
    this.closeAllDropdowns();
  }

  get isLoggedIn(): boolean {
    return this.authService.isLoggedIn();
  }

  get dashboardLink(): string {
    return dashboardRoute(this.authService.currentRole());
  }

  get accountName(): string {
    return this.authService.currentName() || 'Account';
  }

  get currentRoleLabel(): string {
    const role = this.authService.currentRole();
    if (role === 'admin') return 'Administrator';
    if (role === 'organization') return 'Organization';
    if (role === 'user-organizer') return 'Organizer';
    return 'Citizen';
  }

  get languageOptions() {
    return this.languageService.languageOptions;
  }

  get currentLanguageCode(): LanguageCode {
    return this.languageService.code;
  }

  get currentLanguageLabel(): string {
    return this.languageService.currentLabel;
  }

  get showBreadcrumb(): boolean {
    const cleanUrl = this.router.url.split('?')[0].split('#')[0];
    return cleanUrl !== '/' && cleanUrl !== '/login' && cleanUrl !== '/register';
  }

  get isDiscoverActive(): boolean {
    return this.router.url.includes('/discover-services');
  }

  get isAboutActive(): boolean {
    return this.router.url.includes('/about');
  }

  selectLanguage(code: LanguageCode): void {
    this.languageService.setLanguage(code);
    this.closeAllDropdowns();
    this.closeMobileMenu();
  }

  toggleMobileMenu(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.mobileMenuOpen = !this.mobileMenuOpen;
    this.closeAllDropdowns();
    this.syncBodyScroll();
  }

  closeMobileMenu(): void {
    if (!this.mobileMenuOpen) return;
    this.mobileMenuOpen = false;
    this.syncBodyScroll();
  }

  @HostListener('document:click', ['$event'])
  @HostListener('document:touchstart', ['$event'])
  handleOutsideClick(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    // If an open dropdown exists, close if click is outside of dropdown or trigger
    if (this.activeDropdown) {
      const isInsideDropdown = target.closest('.dropdown') || target.closest('.dropdown-trigger-btn') || target.closest('.location-trigger') || target.closest('.location-popup');
      if (!isInsideDropdown) {
        this.closeAllDropdowns();
      }
    }

    // If mobile menu is open and user clicked outside mobile nav (e.g. on scrim/overlay)
    if (this.mobileMenuOpen) {
      const isInsideMobileNav = target.closest('#mobile-navigation');
      const isMenuToggle = target.closest('.menu-button');
      if (!isInsideMobileNav && !isMenuToggle) {
        this.closeMobileMenu();
      }
    }
  }

  @HostListener('document:keydown.escape')
  handleEscape(): void {
    this.closeAllDropdowns();
    this.closeMobileMenu();
  }

  @HostListener('window:resize')
  handleResize(): void {
    if (window.innerWidth > 850) {
      this.closeMobileMenu();
    }
  }

  ngOnDestroy(): void {
    this.routerSubscription.unsubscribe();
    document.body.style.overflow = '';
  }

  logout(): void {
    this.closeAllDropdowns();
    this.closeMobileMenu();
    this.authService.logout();
    void this.router.navigate(['/login']);
  }

  private syncBodyScroll(): void {
    document.body.style.overflow = this.mobileMenuOpen ? 'hidden' : '';
  }
}
