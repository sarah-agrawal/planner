import { supabase, unwrap } from './supabase';

type Itinerary = { id: string; title: string; description: string | null; estimated_cost_per_person: number | null; match_score: number | null };
type Activity = { id: string; google_place_id: string | null; name: string; category: string; estimated_cost: number | null };
type Stop = { id: string; itinerary_id: string; activity_id: string; day_number: number; stop_order: number; start_time: string | null };
type Expense = { id: string; name: string; category: string; amount: number; is_estimate: boolean; paid_by: string | null };
type Split = { expense_id: string; user_id: string; amount_owed: number };
type ItineraryVote = { user_id: string; itinerary_id: string };
type ActivityVote = { user_id: string; activity_id: string; vote: number };

export type PlanningData = {
  itineraries: Itinerary[];
  itineraryVotes: ItineraryVote[];
  activities: Activity[];
  activityVotes: ActivityVote[];
  stops: Stop[];
  expenses: Expense[];
  splits: Split[];
};

export async function loadPlanning(tripId: string): Promise<PlanningData> {
  const client = supabase;
  const [itineraries, itineraryVotes, activities, activityVotes, stops, expenses, splits] = await Promise.all([
    client.from('itineraries').select('id,title,description,estimated_cost_per_person,match_score').eq('trip_id', tripId).order('created_at'),
    client.from('itinerary_votes').select('user_id,itinerary_id').eq('trip_id', tripId),
    client.from('activities').select('id,google_place_id,name,category,estimated_cost').eq('trip_id', tripId).order('created_at'),
    client.from('activity_votes').select('user_id,activity_id,vote').eq('trip_id', tripId),
    client.from('itinerary_activities').select('id,itinerary_id,activity_id,day_number,stop_order,start_time').eq('trip_id', tripId).order('day_number').order('stop_order'),
    client.from('expenses').select('id,name,category,amount,is_estimate,paid_by').eq('trip_id', tripId).order('created_at'),
    client.from('expense_splits').select('expense_id,user_id,amount_owed').eq('trip_id', tripId),
  ]);
  return {
    itineraries: unwrap(itineraries), itineraryVotes: unwrap(itineraryVotes), activities: unwrap(activities),
    activityVotes: unwrap(activityVotes), stops: unwrap(stops), expenses: unwrap(expenses), splits: unwrap(splits),
  };
}
