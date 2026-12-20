import { defineConfig } from 'vite';

// Relative base so the build works at username.github.io/<repo>/ and on any custom domain.
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
});
