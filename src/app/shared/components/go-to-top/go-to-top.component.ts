import { CommonModule } from '@angular/common';
import { Component, HostListener } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-go-to-top',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: '<button *ngIf="visible" type="button" class="go-to-top" aria-label="Go to top" title="Go to top" (click)="goToTop()"><app-icon name="arrow-up"></app-icon></button>',
  styleUrl: './go-to-top.component.css'
})
export class GoToTopComponent {
  visible = false;

  @HostListener('window:scroll')
  onScroll(): void {
    this.visible = window.scrollY > 260;
  }

  goToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
