import { Component, Input } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-dashboard-stat-card',
  standalone: true,
  imports: [IconComponent],
  templateUrl: './dashboard-stat-card.component.html',
  styleUrl: './dashboard-stat-card.component.css'
})
export class DashboardStatCardComponent {
  @Input() label = '';
  @Input() value: number | string = 0;
  @Input() detail = '';
  @Input() icon = '•';
  @Input() accent = 'blue';
}
