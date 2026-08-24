import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/tournament-app/', // Change this to '/subdirectory-name/' if deploying to a subdirectory
  plugins: [react()]
});