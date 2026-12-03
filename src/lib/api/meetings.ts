export type MeetingSlot = { id: string; starts_at: string; yes: string[]; no: string[]; mine: boolean | null };
export type AgendaItem = { id: string; text: string; notes: string; is_core: boolean; added_by_name: string; can_remove: boolean; created_at: string };
export type Meeting = {
  id: string; title: string; purpose: string; agenda: string; agenda_items: AgendaItem[]; week_of: string; duration_minutes: number; location: string; respond_by: string | null;
  status: "open" | "scheduled" | "cancelled"; status_label: string; organiser_name: string; invitees: { id: string; full_name: string }[];
  slots: MeetingSlot[]; chosen_slot: string | null; chosen_at: string | null; is_organiser: boolean; waiting_on: string[]; created_at: string;
};

export const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** The Monday of the week a date falls in, as YYYY-MM-DD. */
export function mondayOf(d = new Date()): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}
