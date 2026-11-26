import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../../../core/constants/app.constants';
import { ApiResponse, unwrapApiResponse } from '../../../core/utils/api.utils';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';

interface MyReport {
  id: number;
  subject?: string;
  description?: string;
  category?: string;
  status?: string;
  resolution?: string;
  event_title?: string;
  image_url?: string;
  created_at?: string;
  updated_at?: string;
}

@Component({
  selector: 'app-citizen-reports',
  standalone: true,
  imports: [CommonModule, LocalizedDatePipe],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.css'
})
export class CitizenReportsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  tab: 'active' | 'solved' | 'rejected' = 'active';
  reports: MyReport[] = [];
  isLoading = true;
  errorMessage = '';

  ngOnInit(): void {
    this.isLoading = true;
    unwrapApiResponse(this.http.get<ApiResponse<MyReport[]>>(`${API_BASE_URL}/reports/my`)).subscribe({
      next: (reports) => { this.reports = reports || []; this.isLoading = false; },
      error: () => { this.errorMessage = 'Unable to load your reports.'; this.isLoading = false; }
    });
  }

  get activeReports(): MyReport[] { return this.reports.filter((r) => r.status !== 'SOLVED' && r.status !== 'CANCELLED'); }
  get solvedReports(): MyReport[] { return this.reports.filter((r) => r.status === 'SOLVED'); }
  get rejectedReports(): MyReport[] { return this.reports.filter((r) => r.status === 'CANCELLED'); }
  get visibleReports(): MyReport[] { return this.tab === 'solved' ? this.solvedReports : this.tab === 'rejected' ? this.rejectedReports : this.activeReports; }
  displayStatus(status?: string): string { return status === 'CANCELLED' ? 'Rejected' : (status || 'OPEN').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()); }
}

