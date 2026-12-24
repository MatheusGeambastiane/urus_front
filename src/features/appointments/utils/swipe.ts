export type SwipeAction = "complete" | "cancel" | "reopen";

export function swipeAction(status: string, dx: number): SwipeAction | null {
  if (dx >= 96 && (status === "agendado" || status === "iniciado")) return "complete";
  if (dx <= -96 && status === "agendado") return "cancel";
  if (dx <= -96 && status === "realizado") return "reopen";
  return null;
}
