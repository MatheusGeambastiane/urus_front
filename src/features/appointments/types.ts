import type { ServiceOption } from "@/src/features/services/types";

export type AppointmentProfessionalSlot = {
  id: string;
  professional: ServiceOption | null;
};

export type ServiceAssignment = {
  professionalSlotId: string | null;
  price: string;
  tips: string;
};

export type AppointmentStatus = "realizado" | "agendado" | "cancelado" | "iniciado";

export type AppointmentService = {
  id: number;
  name: string;
  category_name: string;
};

export type AppointmentCutPhoto = {
  id: number;
  image: string;
  created_at: string;
};

export type AppointmentConflict = {
  id: number;
  date_time: string;
  start_datetime: string;
  finish_datetime: string;
  client_name: string | null;
  services: Array<Pick<AppointmentService, "id" | "name">>;
};

export type AppointmentConflictResponse = {
  code: "appointment_conflict";
  detail: string;
  conflicts: AppointmentConflict[];
};

export type AppointmentProfessionalService = {
  professional: number;
  professional_name?: string;
  service: number;
  service_name?: string;
  price_paid: string;
  tips?: string | null;
};

export type AppointmentSell = {
  id: number;
  type: string;
  price: string;
  date_of_transaction: string;
  transaction_payment: string;
  money_resource: string | null;
  payment_proof: string | null;
  product: number | null;
  product_name?: string | null;
  quantity: number;
  user: number | null;
  user_name?: string | null;
  appointment: number | null;
  bill: number | null;
  created_at?: string;
  updated_at?: string;
};

export type AppointmentClientProfile = {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  phone: string;
  cpf: string | null;
  date_of_birth: string | null;
  profile_pic: string | null;
  is_unregistered_client: boolean;
  profile_url: string;
};

export type AppointmentRescheduleChange = {
  id: number;
  previous_date_time: string;
  new_date_time: string;
  changed_at: string;
  changed_by: { id: number; name: string } | null;
};

export type AppointmentItem = {
  id: number;
  date_time: string;
  start_datetime?: string | null;
  finish_datetime?: string | null;
  client: number | null;
  professional: number | null;
  services: AppointmentService[];
  price_paid: string;
  discount: number | null;
  tips?: string | null;
  payment_type: string | null;
  status: string;
  observations: string | null;
  cut_type?: number | null;
  cut_type_name?: string | null;
  cut_details?: string;
  cut_photos?: AppointmentCutPhoto[];
  professional_name: string | null;
  professional_profile_pic?: string | null;
  client_name: string | null;
  professional_services?: AppointmentProfessionalService[];
  sells?: AppointmentSell[];
  created_at?: string;
  updated_at?: string;
  appointment_origin?: string | null;
  client_completed_appointments_total?: number | null;
  client_completed_appointments_current_month_total?: number | null;
  client_last_completed_appointment_id?: number | null;
  client_last_completed_appointment_date?: string | null;
  client_profile?: AppointmentClientProfile | null;
  was_rescheduled?: boolean;
  reschedule_count?: number;
  reschedule_history?: AppointmentRescheduleChange[];
};

export type ProfessionalIntervalForDay = {
  id: number;
  professional_id: number;
  professional_name: string;
  hour_start: string;
  hour_finish: string;
  date_start: string | null;
  date_finish: string | null;
  is_recurring: boolean;
};

export type AppointmentsResponse = {
  count: number;
  next: string | null;
  previous: string | null;
  results: AppointmentItem[];
  completed_total_price: string;
  completed_total_count: number;
  total?: number;
  total_scheduled?: string;
  scheduled_status_total?: string;
  scheduled_by_professional?: Array<{
    id: number;
    name: string;
    count: number;
    total: string;
  }>;
  professional_intervals?: ProfessionalIntervalForDay[];
  day_restriction: {
    id: number;
    start_datetime: string;
    finish_datetime: string;
    is_all_day: boolean;
  } | null;
};

export type Last7DaysItem = {
  day?: number;
  date?: string;
  start_date?: string;
  end_date?: string;
  count: number;
  total?: string | null;
};

export type Last7DaysResponse = {
  last_7_days: Last7DaysItem[];
  top_day_in_month: Last7DaysItem | null;
  top_best_finance_day?: {
    day: number;
    date: string;
    total: string;
  } | null;
};
