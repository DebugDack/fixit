// Minimal typing for the Vite env variable we use (avoids depending on vite/client types).
interface ImportMetaEnv {
  readonly VITE_PROXY_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
