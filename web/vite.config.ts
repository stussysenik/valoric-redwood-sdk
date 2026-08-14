import dns from 'dns'
import type { UserConfig } from 'vite'
import { defineConfig } from 'vite'
import redwood from '@redwoodjs/vite'

// So that Vite will load on localhost instead of `127.0.0.1`.
// See: https://vitejs.dev/config/server-options.html#server-host.
dns.setDefaultResultOrder('verbatim')

// @unocss/vite is ESM-only — dynamic import so Vite 5's require() loader can resolve it.
export default defineConfig(async () => {
  const { default: UnoCSS } = await import('@unocss/vite');
  const viteConfig: UserConfig = {
    plugins: [redwood(), UnoCSS()],
  };
  return viteConfig;
})
