import { OrganizationSummary } from './service.model';

export interface GatherlyEvent {
  id: number;
  title: string;
  description: string;
  full_description: string;
  category: string;
  date: string;
  start_time: string;
  end_time: string;
  location: string;
  image_url?: string;
  capacity?: number;
  available_slots?: number;
  volunteer_slots?: number;
  registration_deadline?: string;
  pincode?: string;
  registration_information?: string;
  volunteers_allowed?: boolean;
  event_status?: string;
  current_registrations?: number;
  current_volunteers?: number;
  registration_open?: boolean;
  volunteer_open?: boolean;
  organization: OrganizationSummary;
}
