import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EventEmitter, Input, Output } from '@angular/core';
import { GatherlyEvent } from '../../../core/models/event.model';
import { LocalizedDatePipe } from '../../pipes/localized-date.pipe';

@Component({
  selector: 'app-event-card',
  standalone: true,
  imports: [CommonModule, LocalizedDatePipe],
  templateUrl: './event-card.component.html',
  styleUrl: './event-card.component.css'
})
export class EventCardComponent {
  @Input({ required: true }) event!: GatherlyEvent;
  @Output() details = new EventEmitter<GatherlyEvent>();

  openDetails(): void {
    this.details.emit(this.event);
  }
}

