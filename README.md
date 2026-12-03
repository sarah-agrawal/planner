# Planner

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

The app connects to the Trips Project in Supabase using its browser publishable key. To use a different project, copy `.env.example` to `.env.local` and set both variables to that project's URL and publishable key. The database needs the team's Pages 1–8 schema and Planner MVP RLS Policies.

1. Sign up or sign in to Planner. Confirm your email first if prompted.
2. Create a trip. To invite someone, ask them for the account ID displayed on their Invitations page. Enter it under **Invite Friends** on the trip overview. They accept from **Invitations**.
3. Set preferences, then open **Continue Planning**. The organizer can create itinerary options, add activities and itinerary stops, select an itinerary, and log and split expenses. Joined members can vote on itineraries and activities.

Run `npm run build` to type-check and build the app for deployment. A static host must serve `index.html` for client-side routes.

## Activity search

Set the server-side `GEOAPIFY_API_KEY` in `.env.local` and in the server environment for Vercel. Restart Vite after changing the key. The Vercel API route and local Vite middleware share the same Geoapify-backed endpoint. **Open in Google Maps** opens an external link and requires no Google API key.

Itinerary generation and activity search use Geoapify. Food, sightseeing, and shopping results can include places matched by name and location to [English Wikivoyage](https://en.wikivoyage.org/) listings. These matches do not supply review ratings. Itinerary thumbnails use place photo metadata or Wikimedia images when available.

Activities store the place reference, coordinates, address, and any photo URL in the existing `google_place_id` column. Older records without a verified reference stay out of the itinerary view until matched again. Map links search for the place name and address.
