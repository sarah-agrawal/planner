import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { placesHandler } from './api/places.ts';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const handler = placesHandler(
    env.GEOAPIFY_API_KEY,
    env.VITE_SUPABASE_URL || 'https://ppduhkxmmnhvdfjwuwws.supabase.co',
    env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_89YSyIgUIWjT0xXPlHupnA_x961osk3',
  );
  const places: Plugin = {
    name: 'planner-places',
    configureServer(server) {
      server.middlewares.use('/api/places', (req, res) => void handler(req, res));
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/places', (req, res) => void handler(req, res));
    },
  };
  return { plugins: [react(), places] };
});
