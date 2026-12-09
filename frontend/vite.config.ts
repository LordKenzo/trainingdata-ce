import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Identificativo della build: incorporato nel JS e scritto in /version.json.
// Una scheda aperta prima di un deploy lo confronta e si ricarica (vedi useBuildVersionGuard):
// con nomi fissi, altrimenti, il vecchio index.js in memoria caricherebbe i chunk nuovi.
const BUILD_ID = String(Date.now())

// https://vite.dev/config/
export default defineConfig({
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  plugins: [
    react(),
    {
      name: 'build-version',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) })
      },
    },
  ],
  server: {
    port: 5173,
    strictPort: false, // se occupata, Vite prova la successiva; il backend accetta 5173-5175
  },
  build: {
    // Nomi fissi (senza hash) per gli asset entry point.
    // Su shared hosting il proxy edge può cachare per URL: con hash variabili
    // ogni deploy lascia in cache il vecchio JS finché il TTL non scade.
    // Con nomi fissi il proxy è costretto a rivalidare via ETag/Last-Modified.
    rollupOptions: {
      output: {
        entryFileNames: 'assets/index.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name].[ext]',
      },
    },
  },
})

// Tue Apr 21 15:12:54 CEST 2026
// deploy Tue Apr 21 15:17:31 CEST 2026
// deploy Tue Apr 21 15:19:40 CEST 2026
// deploy Tue Apr 21 15:21:47 CEST 2026
