# Backstory

**The flow map your handoff was missing.** Document a product flow as a graph of screens — drop each screen as a node, draw the typed links between them, attach context, edge cases and the Figma frame — and hand developers something they can actually follow.

It's a **handoff document**, not a project tracker: no status/done columns, just the flow and the detail a developer needs to build each screen.

---

## Deploy it & share it (Vercel + free KV)

Out of the box the app runs anywhere, but it only saves to the **current browser**. To get one shared copy everyone can open and edit, host it on Vercel with a small key-value store. ~5 minutes:

1. **Push this folder to a Git repo** (GitHub/GitLab), or install the CLI: `npm i -g vercel`.
2. **Create the Vercel project** — import the repo at [vercel.com/new](https://vercel.com/new) (Framework preset: **Other**), or run `vercel` from this folder. It deploys as a static site plus one serverless function (`/api/store`).
3. **Add a KV store** — in the Vercel project: **Storage → Create Database → Upstash (Redis / KV)**, then **Connect** it to the project. That automatically sets the `KV_REST_API_URL` and `KV_REST_API_TOKEN` env vars.
4. **Redeploy** (Deployments → ⋯ → Redeploy) so the function picks up the env vars.
5. Open the URL. The first visit seeds the demo projects into the store; after that, **everyone who opens the link sees and edits the same data.**

Share the deployment URL with your team. In the app, **Share** shows the live link (and a per-project deep link). Each person's name and Edit toggle are stored on **their own device**; the projects, screens and comments are shared.

> **No store connected?** The app still works — it just falls back to per-browser `localStorage`, and the Share dialog tells you so. No errors, no setup required to try it.

> **Access:** there's no login — anyone with the link can edit. That's usually fine for an internal handoff; if you need read-only/private, put it behind Vercel password protection (Project → Settings → Deployment Protection) or add auth to `/api/store`.

### Run locally
- Static only: open `index.html`, or `python3 -m http.server 5599`. (Saves to your browser.)
- With the Vercel backend: `npm i` then `vercel dev` (uses your linked KV store).
- **With the local Django backend (saves to this folder):**
  ```bash
  python3 -m venv .venv && source .venv/bin/activate   # first time only
  pip install "Django>=5.0"                             # first time only
  python manage.py migrate                              # first time only
  python manage.py runserver 5599
  ```
  Open <http://localhost:5599>. Projects, screens and comments are saved to
  `./data/db.sqlite3` — one shared copy on this machine, no browser/localStorage.
  The Django view (`store/views.py`) speaks the same `/api/store` contract as the
  Vercel function, so `js/app.js` is unchanged.

### Sharing, roles & invite emails (Django backend)
In a project, **Share** lets you invite people by email and give each **Editor** or
**Viewer** access. Viewers get a read-only, comment-only UI; the roster is stored
under `gd:people:<project>`. It's **honor-system** (the UI enforces roles, but the
raw link still works — not a security boundary).

Each person row has **Copy** (copies their invite link) and **Email** (sends it):

- **No setup:** the invite email is printed to the **server console** and the app
  tells you to use *Copy* instead. Nothing breaks.
- **To actually send mail:** `cp .env.example .env`, fill in SMTP creds (Gmail needs
  a 16-char [App Password](https://myaccount.google.com/apppasswords) with 2-Step
  Verification on), and **restart** the server. The *Email* button then delivers the
  invite via `POST /api/invite`.

---

## The canvas

- **Pan** — drag empty canvas, or two-finger scroll. **Zoom** — ⌘/Ctrl + scroll, or − / % / + ; **Fit** frames the whole flow (runs on open).
- **Link** — in Edit mode, drag a node's right-edge handle onto another node. Click any link line to edit/delete it.
- **Add** — double-click empty canvas, or **+ Screen**.

## Link types

Each link carries a colour, icon and chip: **User action** (coral), **System / async** (slate), **Error / edge case** (brick red), **Back / navigation** (grey, dashed). In a screen's panel, *Reached from* and *Goes to* are editable rows — pick the real screen, set the type, write the trigger.

## Figma

Set a Figma frame link per screen; the panel embeds it and shows a **View in Figma ↗** link so a viewer can jump to the source. (Embeds need the Figma file set to *Anyone with the link → can view*.)

## Structure

```
backstory/
├── index.html        markup shell (Playfair Display for titles)
├── css/{tokens,app}.css
├── js/app.js          all behavior; the `store` object is the only persistence seam
├── api/store.js       Vercel serverless function (Upstash Redis / Vercel KV)
├── package.json       declares @upstash/redis for the function
└── assets/logo.svg
```

### How persistence works
`js/app.js` talks to a single `store` object. On a hosted deploy it calls `/api/store` for **shared** data (projects, screens, comments) and keeps **personal** data (your name, view prefs) in `localStorage`. If `/api/store` isn't available it transparently uses `localStorage` for everything. To use a different backend (Supabase, your own API), reimplement `/api/store` or the `apiGet/apiSet/apiDel` helpers — nothing else changes.

## Design

Warm, editorial, Claude-style: ivory paper, warm ink, a single coral accent, Playfair Display for titles. Everything lives in `css/tokens.css`.

---

Built as a handoff tool. Use it, fork it, restyle `tokens.css`.
