import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, catchError, map, of, tap } from 'rxjs';
import { API_BASE_URL } from '../constants/app.constants';

export interface MhPincode {
  pincode: number | string;
  area: string;
}

const PINCODE_KEY = 'gatherly-pincode';
const AREA_KEY = 'gatherly-area';

@Injectable({ providedIn: 'root' })
export class PincodeService {
  private readonly http = inject(HttpClient);
  private readonly selectedPincodeSubject = new BehaviorSubject<string>(localStorage.getItem(PINCODE_KEY) || '');
  readonly selectedPincode$ = this.selectedPincodeSubject.asObservable();
  readonly selectedArea = signal(localStorage.getItem(AREA_KEY) || '');

  private cachedPincodes: MhPincode[] | null = null;

  get selectedPincode(): string {
    return this.selectedPincodeSubject.value;
  }

  getMhPincodes(): Observable<MhPincode[]> {
    if (this.cachedPincodes && this.cachedPincodes.length > 0) {
      return of(this.cachedPincodes);
    }

    // Try API first, fallback to static asset from resources/public data
    return this.http.get<MhPincode[] | { data: MhPincode[] }>(`${API_BASE_URL}/pincodes/mh`).pipe(
      catchError(() => this.http.get<MhPincode[]>('/assets/data/mh_pincode.json')),
      map((response) => {
        if (Array.isArray(response)) {
          return response;
        }
        if (response && typeof response === 'object' && 'data' in response && Array.isArray(response.data)) {
          return response.data;
        }
        return [];
      }),
      tap((list) => {
        if (list && list.length > 0) {
          this.cachedPincodes = list;
        }
      })
    );
  }

  lookupCity(pincode: string): Observable<string | null> {
    const pin = (pincode || '').trim();
    if (!pin) return of(null);

    return this.getMhPincodes().pipe(
      map((list) => {
        const match = list.find((item) => String(item.pincode).trim() === pin);
        return match ? match.area : null;
      })
    );
  }

  setPincode(pincode: string, area: string): void {
    const pin = (pincode || '').trim();
    const name = (area || '').trim();
    this.selectedPincodeSubject.next(pin);
    this.selectedArea.set(name);
    if (pin) localStorage.setItem(PINCODE_KEY, pin);
    else localStorage.removeItem(PINCODE_KEY);
    if (name) localStorage.setItem(AREA_KEY, name);
    else localStorage.removeItem(AREA_KEY);
  }

  clear(): void {
    this.setPincode('', '');
  }
}
