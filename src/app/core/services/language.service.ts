import { DOCUMENT } from '@angular/common';
import { Injectable, NgZone, inject, signal } from '@angular/core';
import { LANGUAGE_OPTIONS, TRANSLATIONS } from '../i18n/translations';
import { LanguageCode } from '../i18n/translations.types';

const STORAGE_KEY = 'gatherly-language';
const TRANSLATED_ATTRIBUTES = ['placeholder', 'aria-label', 'title', 'alt'] as const;

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private readonly codeSignal = signal<LanguageCode>(this.readStoredLanguage());

  readonly currentLanguage = this.codeSignal.asReadonly();
  readonly languageOptions = LANGUAGE_OPTIONS;

  private readonly textRecords = new WeakMap<Text, { original: string; applied: string }>();
  private readonly attributeRecords = new WeakMap<Element, Map<string, { original: string; applied: string }>>();
  private observer?: MutationObserver;
  private applying = false;
  private scheduled = false;

  constructor() {
    this.applyDocumentLanguage();
    this.observeDom();
  }

  get code(): LanguageCode {
    return this.codeSignal();
  }

  get currentLabel(): string {
    return LANGUAGE_OPTIONS.find((option) => option.code === this.code)?.label ?? 'English';
  }

  setLanguage(code: LanguageCode): void {
    if (!LANGUAGE_OPTIONS.some((option) => option.code === code)) return;
    this.observer?.disconnect();
    this.codeSignal.set(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // Storage may be unavailable in private browsing; the in-memory choice still works.
    }
    this.applyDocumentLanguage();
    this.applyToDocument();
  }

  private readStoredLanguage(): LanguageCode {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'en' || stored === 'hi' || stored === 'mr') return stored;
    } catch {
      // Fall back to English when storage is unavailable.
    }
    return 'en';
  }

  private applyDocumentLanguage(): void {
    this.document.documentElement.lang = this.code;
  }

  private observeDom(): void {
    if (typeof MutationObserver === 'undefined' || !this.document.body) return;
    this.zone.runOutsideAngular(() => {
      this.observer = new MutationObserver(() => this.scheduleApply());
      this.observeBody(this.document.body);
    });
  }

  private observeBody(body: HTMLElement): void {
    this.observer?.observe(body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...TRANSLATED_ATTRIBUTES]
    });
  }

  private scheduleApply(): void {
    if (this.applying || this.scheduled) return;
    this.scheduled = true;
    this.zone.runOutsideAngular(() => {
      queueMicrotask(() => {
        this.scheduled = false;
        this.applyToDocument();
      });
    });
  }

  private applyToDocument(): void {
    const body = this.document.body;
    if (!body || this.applying) return;

    this.observer?.disconnect();
    this.applying = true;
    try {
      const walker = this.document.createTreeWalker(
        body,
        NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
      );
      let node: Node | null;
      while ((node = walker.nextNode())) {
        if (node.nodeType === Node.TEXT_NODE) {
          this.applyText(node as Text);
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          this.applyAttributes(node as Element);
        }
      }
    } finally {
      this.applying = false;
      this.observer?.observe(body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: [...TRANSLATED_ATTRIBUTES]
      });
    }
  }

  private applyText(node: Text): void {
    const current = node.nodeValue ?? '';
    if (!current.trim()) return;

    let record = this.textRecords.get(node);
    if (!record) {
      record = { original: current, applied: current };
      this.textRecords.set(node, record);
    } else if (current !== record.applied) {
      record.original = current;
      record.applied = current;
    }

    const key = this.normalize(record.original);
    const translated = this.translateKey(key);
    const next = this.withWhitespace(record.original, translated);
    if (node.nodeValue !== next) {
      node.nodeValue = next;
      record.applied = next;
    }
  }

  private applyAttributes(element: Element): void {
    let stored = this.attributeRecords.get(element);
    if (!stored) {
      stored = new Map<string, { original: string; applied: string }>();
      this.attributeRecords.set(element, stored);
    }

    for (const attribute of TRANSLATED_ATTRIBUTES) {
      const current = element.getAttribute(attribute);
      if (current === null) {
        stored.delete(attribute);
        continue;
      }

      let record = stored.get(attribute);
      if (!record) {
        record = { original: current, applied: current };
        stored.set(attribute, record);
      } else if (current !== record.applied) {
        record.original = current;
        record.applied = current;
      }

      const key = this.normalize(record.original);
      const translated = this.translateKey(key);
      const next = this.withWhitespace(record.original, translated);
      if (current !== next) {
        element.setAttribute(attribute, next);
        record.applied = next;
      }
    }
  }

  private translateKey(key: string): string {
    if (!key || this.code === 'en') return key;
    return TRANSLATIONS[this.code][key] ?? key;
  }

  private normalize(value: string): string {
    return value.trim().replace(/\s+/g, ' ');
  }

  private withWhitespace(original: string, translated: string): string {
    const leading = original.slice(0, original.length - original.trimStart().length);
    const trailing = original.slice(original.trimEnd().length);
    return `${leading}${translated}${trailing}`;
  }
}
