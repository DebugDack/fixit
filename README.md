# FIXIT

Car repair for complete beginners. Save your car (make, model, year, engine), describe what's wrong (optionally with a photo), and get: whether it's safe to drive, likely causes, the real parts for your car with icons and a diagram of where they sit, the tools, step-by-step fixes with checkboxes and YouTube/photo links for your exact model, DIY vs garage cost, and a glossary of car words. Installable as an app on phone and PC (PWA), works offline for saved repairs.

Stack: TypeScript + Vite, no runtime dependencies. AI: Anthropic API (Claude). Data stays in the browser (localStorage).

## Project layout

```
index.html              app shell
src/main.ts             views, routing, events
src/api.ts              calls Claude (direct with your key, or via the proxy)
src/storage.ts          history + settings in localStorage
src/image.ts            photo downscaling
src/demo.ts             canned demo plan (no key needed)
src/art.ts              part/tool icons and the car diagram (SVG)
shared/prompt.ts        system prompt, JSON schema, model list (used by app AND proxy)
worker/                 Cloudflare Worker proxy for release (hides the API key)
public/                 icons, manifest, service worker
.github/workflows/      auto-deploy to GitHub Pages
```

## Three ways it can talk to Claude

The app picks automatically:
1. **Inside Claude (artifact)** — no key; uses the viewer's Claude plan. Build with `node build-artifact.mjs` (needs esbuild) → `dist-artifact/index.html`.
2. **Proxy** — set `VITE_PROXY_URL`; your key stays on the server (see Release below).
3. **Direct** — each user pastes their own Anthropic API key in Settings.

## Run locally

Needs Node.js 20+.

```
npm install
npm run dev
```

Open http://localhost:5173 → Settings → paste an Anthropic API key (console.anthropic.com → API Keys). Or press **Try demo** with no key.

## Testing on GitHub Pages

1. Create a repo called `fixit` on GitHub and push this folder to the `main` branch.
2. Repo → Settings → Pages → Source: **GitHub Actions**.
3. Every push to `main` builds and deploys to `https://<username>.github.io/fixit/`.

In this mode each tester pastes their own API key in Settings. The key is stored only in their browser and sent only to Anthropic. Set a monthly spend limit in the Anthropic console.

## Release: hide the API key (Cloudflare Worker, free tier)

So users don't need a key, run the proxy. It holds your key, pins the prompt/model/limits, and only accepts requests from your site.

```
cd worker
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler deploy
```

Edit `ALLOWED_ORIGINS` in `worker/wrangler.toml` first if your site isn't `https://debugdack.github.io`.

Then in GitHub: repo → Settings → Secrets and variables → Actions → **Variables** → add `VITE_PROXY_URL` = the Worker URL wrangler printed. Re-run the deploy workflow. The app now uses the proxy and hides the API-key settings.

Before a public launch, also:
- Add rate limiting in front of the Worker (Cloudflare dashboard → Security → WAF → Rate limiting rules), since everyone's usage is billed to your key.
- Set a hard spend limit in the Anthropic console.
- Add a privacy policy page (photos and descriptions are sent to Anthropic for processing).

## Changing the AI behaviour

All of it is in `shared/prompt.ts`: the safety rules, the output fields, and the allowed models. The app and the proxy both use that file, so one edit updates both.
