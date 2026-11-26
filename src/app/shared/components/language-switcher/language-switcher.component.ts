import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, inject } from '@angular/core';
import { LanguageCode } from '../../../core/i18n/translations.types';
import { LanguageService } from '../../../core/services/language.service';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-language-switcher',
  standalone: true,
  imports: [CommonModule, IconComponent],
  templateUrl: './language-switcher.component.html',
  styleUrl: './language-switcher.component.css'
})
export class LanguageSwitcherComponent {
  private readonly elementRef = inject(ElementRef);
  private readonly languageService = inject(LanguageService);

  isOpen = false;

  get languageOptions() {
    return this.languageService.languageOptions;
  }

  get currentLanguageCode(): LanguageCode {
    return this.languageService.code;
  }

  get currentLanguageLabel(): string {
    return this.languageService.currentLabel;
  }

  toggle(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.isOpen = !this.isOpen;
  }

  close(): void {
    this.isOpen = false;
  }

  selectLanguage(code: LanguageCode): void {
    this.languageService.setLanguage(code);
    this.close();
  }

  @HostListener('document:click', ['$event'])
  @HostListener('document:touchstart', ['$event'])
  onDocumentClick(event: Event): void {
    if (!this.isOpen) return;
    const target = event.target as Node;
    if (!this.elementRef.nativeElement.contains(target)) {
      this.close();
    }
  }
}
