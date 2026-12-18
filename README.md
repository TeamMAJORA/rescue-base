# RescueBase (Frontend)

RescueBase: Integrated Shelter Management and Adoption Information System, by Team MAJORA.

This is the website (React + Vite). It needs the backend (`rescuebase-server`) running to show any data.

Live site: https://rescue-base.vercel.app

## Rules (read first)

- Never commit `.env`. It is in `.gitignore`; keep it there.
- Ask the team lead for the real `.env` values. Do not post them in chats or screenshots.
- Use test accounts only when testing.
- Start the backend before the frontend.

## Requirements

| Tool | Version | Check |
|---|---|---|
| Node.js (LTS) | 20.19 or newer (22 recommended) | `node -v` |
| npm | comes with Node.js | `npm -v` |
| Git | any | `git -v` |

A modern browser (Chrome, Edge, Firefox or Safari) is enough to use the site.

## Setup

1. Install the packages:

   ```bash
   cd rescue-base
   npm install
   ```

   This installs everything in `package.json`, including React, Vite, Firebase (Google sign-in), Leaflet and react-leaflet (maps), react-leaflet-cluster (map pin groups), qrcode and jsqr (QR tags and scanning), and canvas-confetti.

2. Create a file named `.env` in `rescue-base/` with these keys:

   ```env
   # Backend address (no trailing slash)
   VITE_BACKEND_URL=http://localhost:5000

   # Firebase web app config (Google sign-in)
   VITE_GOOGLE_API_KEY=
   VITE_AUTH_DOMAIN_ENV=
   VITE_PROJECT_ENV=
   VITE_STORAGE_ENV=
   VITE_MESSAGE_SENDER_ENV=
   VITE_APPID_ENV=
   ```

   Vite only reads keys that start with `VITE_`. Restart `npm run dev` after changing `.env`.

3. Start the site:

   ```bash
   npm run dev
   ```

   Open http://localhost:5173.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the site with live reload (port 5173) |
| `npm run build` | Builds the production site into `dist/` |
| `npm run preview` | Runs the built site locally (port 4173) |
| `npm run lint` | Checks the code with ESLint |

## Deployment (Vercel)

- Vercel builds with `npm run build`.
- `vercel.json` sends `/api/...` requests to the backend through the ngrok address, so the site works on mobile data. On Vercel, set `VITE_BACKEND_URL=https://rescue-base.vercel.app`.
- In Firebase, add your domain under Authentication > Settings > Authorized domains.

## Troubleshooting

| Problem | Fix |
|---|---|
| `'vite' is not recognized` or missing modules | Run `npm install` |
| Site loads but shows no data | The backend is not running, or `VITE_BACKEND_URL` is wrong |
| Google sign-in popup fails | Check the Firebase keys in `.env`, and add `localhost` to Firebase Authorized domains |
| `.env` changes do nothing | Stop and restart `npm run dev` |
| Install errors after pulling | Delete `node_modules`, then run `npm install` again |

## Related

- Backend: `rescuebase-server` (see its README)
- AI service: `ai-model` (match scores and intake forecast)
