export type Member = { id: string; name: string; role: 'Organizer' | 'Joined'; color: string };
export type Preferences = {
  dates: string[];
  budgetMin: number | null;
  budgetMax: number | null;
  interests: string[];
  activities: string[];
};
export type Trip = {
  id: string;
  ownerId: string;
  selectedItineraryId: string | null;
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  description: string;
  members: Member[];
  status: 'Planning' | 'Preferences open' | 'Confirmed';
  preferenceSubmissions: number;
  budgets: { userId: string; min: number; max: number }[];
  availability: { date: string; count: number }[];
  mustDoActivities: string[];
  popularInterests: { interest: string; count: number }[];
  preferences?: Preferences;
};

export function formatDate(iso: string): string {
  if (!iso) return 'To be decided';
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(y, m - 1, d));
}
export function formatDateRange(from: string, to: string): string {
  if (!from || !to) return 'Dates not set';
  const start = formatDate(from);
  const end = formatDate(to);
  const [y1, m1] = from.split('-').map(Number);
  const [y2, m2] = to.split('-').map(Number);
  if (y1 === y2 && m1 === m2) {
    const month = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date(y1, m1 - 1, 1));
    return `${month} ${Number(from.slice(-2))}–${Number(to.slice(-2))}, ${y1}`;
  }
  return `${start} – ${end}`;
}
