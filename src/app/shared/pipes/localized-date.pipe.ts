import { Pipe, PipeTransform, inject } from '@angular/core';
import { formatDate } from '@angular/common';
import { LanguageService } from '../../core/services/language.service';

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  hi: 'hi-IN',
  mr: 'mr-IN'
};

@Pipe({ name: 'localizedDate', standalone: true, pure: false })
export class LocalizedDatePipe implements PipeTransform {
  private readonly languageService = inject(LanguageService);

  transform(value: Date | string | number | null | undefined, format = 'mediumDate', timezone?: string): string {
    if (value == null || value === '') return '';
    const locale = LOCALE_MAP[this.languageService.code] || 'en-US';
    try {
      return formatDate(value, format, locale, timezone);
    } catch {
      return String(value);
    }
  }
}
