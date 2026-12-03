import { supabase } from './supabase';

type CreateTripInput = {
  name: string;
  destination: string;
  startDate: string | null;
  endDate: string | null;
  description?: string;
};

export async function createTrip(input: CreateTripInput) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) throw new Error('Please sign in first.');

  const { data: trip, error: tripError } = await supabase
    .from('trips')
    .insert({
      created_by: user.id,
      name: input.name,
      destination: input.destination,
      start_date: input.startDate || null,
      end_date: input.endDate || null,
      description: input.description || null,
    })
    .select()
    .single();

  if (tripError) throw tripError;

  const { error: memberError } = await supabase
    .from('trip_members')
    .insert({
      trip_id: trip.id,
      user_id: user.id,
      role: 'organizer',
      status: 'joined',
    });

  if (memberError) {
    const { error: cleanupError } = await supabase
      .from('trips')
      .delete()
      .eq('id', trip.id);

    if (cleanupError) {
      throw new Error(
        `Trip ${trip.id} was created, but adding the organizer failed: ${memberError.message}. Cleanup also failed: ${cleanupError.message}`
      );
    }

    throw new Error(
      `Unable to add organizer: ${memberError.message}`
    );
  }

  return trip;
}
