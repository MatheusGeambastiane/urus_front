"use client";

import { useEffect, useRef, useState } from "react";
import type { AppointmentItem } from "@/src/features/appointments/types";
import { AppointmentCard } from "@/src/features/appointments/components/AppointmentCard";
import type { ServiceSimpleOption } from "@/src/features/services/types";
import type { PaymentType } from "@/src/shared/types/payment";

type AppointmentListProps = {
  appointments: AppointmentItem[];
  servicesList: ServiceSimpleOption[];
  onOpen: (appointmentId: number) => void;
  onComplete: (appointmentId: number, paymentType: PaymentType, serviceIds: number[]) => Promise<void> | void;
  onCancel: (appointmentId: number) => Promise<void> | void;
  onReopen: (appointmentId: number) => Promise<void> | void;
  statusUpdatingId: number | null;
};

const INITIAL_VISIBLE_APPOINTMENTS = 10;
const APPOINTMENTS_BATCH_SIZE = 8;

export function AppointmentList({
  appointments,
  servicesList,
  onOpen,
  onComplete,
  onCancel,
  onReopen,
  statusUpdatingId,
}: AppointmentListProps) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_APPOINTMENTS);
  const [previousAppointments, setPreviousAppointments] = useState(appointments);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  if (appointments !== previousAppointments) {
    setPreviousAppointments(appointments);
    setVisibleCount(INITIAL_VISIBLE_APPOINTMENTS);
  }

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || visibleCount >= appointments.length) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (!entry?.isIntersecting) {
          return;
        }

        setVisibleCount((current) => Math.min(current + APPOINTMENTS_BATCH_SIZE, appointments.length));
      },
      {
        rootMargin: "320px 0px",
      },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [appointments.length, visibleCount]);

  const visibleAppointments = appointments.slice(0, visibleCount);
  const hasMoreAppointments = visibleCount < appointments.length;

  return (
    <section className="space-y-0">
      {visibleAppointments.map((appointment, index) => (
        <div key={`${appointment.id}:${appointment.status}:${appointment.payment_type}:${appointment.services.map((service) => service.id).join(",")}`} className={index === visibleAppointments.length - 1 ? "last:border-0" : ""}>
          <AppointmentCard
            appointment={appointment}
            servicesList={servicesList}
            onOpen={onOpen}
            onComplete={onComplete}
            onCancel={onCancel}
            onReopen={onReopen}
            completing={statusUpdatingId === appointment.id}
          />
        </div>
      ))}
      {hasMoreAppointments ? <div ref={loadMoreRef} className="h-6" aria-hidden="true" /> : null}
    </section>
  );
}
