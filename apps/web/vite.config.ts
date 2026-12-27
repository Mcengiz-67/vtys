import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'

const target = process.env.VITE_GATEWAY_TARGET ?? 'http://localhost:4000'
export default defineConfig({
  plugins: [vue(), tailwind()],
  server: {
    port: 5173, strictPort: true,
    proxy: { '/api': target, '/health': target, '/docs/api': target },
  },
})
