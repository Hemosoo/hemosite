import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

const page = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// Served from https://hemosoo.com/, the apex, so assets live at the root.
// public/CNAME is what tells Pages the domain; the two have to agree or every
// asset 404s under a path prefix that is no longer there.
//
// The site is at / (the one continuous world in src/world; see REVAMP.md). The
// bamboo sword journey it came from is kept at /r/, the original site at
// /classic/ and J ("Unfolded") at /j/. Redesign alternatives are built alongside it at /a/
// to /r/, each its own HTML entry (plain directories on Pages, no
// router), so they can be compared without touching the site.
export default defineConfig({
  base: '/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: page('./index.html'),
        classic: page('./classic/index.html'),
        a: page('./a/index.html'),
        b: page('./b/index.html'),
        c: page('./c/index.html'),
        d: page('./d/index.html'),
        e: page('./e/index.html'),
        f: page('./f/index.html'),
        g: page('./g/index.html'),
        h: page('./h/index.html'),
        i: page('./i/index.html'),
        j: page('./j/index.html'),
        k: page('./k/index.html'),
        m: page('./m/index.html'),
        n: page('./n/index.html'),
        o: page('./o/index.html'),
        p: page('./p/index.html'),
        q: page('./q/index.html'),
        r: page('./r/index.html'),
      },
    },
  },
})
