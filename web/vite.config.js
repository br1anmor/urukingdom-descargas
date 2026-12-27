import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base relativa: funciona igual en GitHub Pages (subcarpeta) que en un dominio propio.
export default defineConfig({ base: './', plugins: [react(), tailwindcss()] })
