export type Member = { id: string; name: string; role: 'Organizer' | 'Joined'; color: string };
export type Preferences = {
  dates: string[];
  budgetMin: number;
  budgetMax: number;
  interests: string[];
  activities: string[];
};
export type Trip = {
  id: string;
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  description: string;
  members: Member[];
  status: 'Planning' | 'Preferences open' | 'Confirmed';
  preferenceSubmissions: number;
  preferences?: Preferences;
};

export const currentMember: Member = { id: 'tyler', name: 'Tyler Pak', role: 'Organizer', color: '#F59E0B' };

export const seedTrips: Trip[] = [
  {
    id: 'tokyo', name: 'Spring Break in Japan', destination: 'Tokyo, Japan', startDate: '2027-03-15', endDate: '2027-03-22',
    description: 'Explore Tokyo, try local food, and visit attractions.', status: 'Planning', preferenceSubmissions: 2,
    members: [currentMember, { id: 'sarah', name: 'Sarah Agrawal', role: 'Joined', color: '#A855F7' }, { id: 'ryan', name: 'Ryan Lee', role: 'Joined', color: '#2563EB' }, { id: 'john', name: 'Johnathan Curry', role: 'Joined', color: '#14B8A6' }],
  },
  {
    id: 'paris', name: 'Summer in Paris', destination: 'Paris, France', startDate: '2027-06-05', endDate: '2027-06-12',
    description: 'Explore Paris with friends.', status: 'Preferences open', preferenceSubmissions: 1,
    members: [currentMember, { id: 'sarah', name: 'Sarah Agrawal', role: 'Joined', color: '#A855F7' }, { id: 'ryan', name: 'Ryan Lee', role: 'Joined', color: '#2563EB' }],
  },
  {
    id: 'nyc', name: 'New York Getaway', destination: 'New York, USA', startDate: '2027-08-10', endDate: '2027-08-14',
    description: 'A long weekend in New York.', status: 'Confirmed', preferenceSubmissions: 5,
    members: [currentMember, { id: 'sarah', name: 'Sarah Agrawal', role: 'Joined', color: '#A855F7' }, { id: 'ryan', name: 'Ryan Lee', role: 'Joined', color: '#2563EB' }, { id: 'john', name: 'Johnathan Curry', role: 'Joined', color: '#14B8A6' }, { id: 'alex', name: 'Alex Chen', role: 'Joined', color: '#EC4899' }],
  },
];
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
