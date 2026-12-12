import { AppointmentCutPage } from "@/src/features/appointments/pages/AppointmentCutPage";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AppointmentCutPage id={id} />;
}
