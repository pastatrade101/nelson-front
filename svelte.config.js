import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter(),
    // Small stylesheets go inline in the first HTML instead of blocking the
    // first paint as separate requests (the main sheet stays a cached file).
    inlineStyleThreshold: 16384
  }
};

export default config;
