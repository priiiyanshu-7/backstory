# Deploy to Render (from GitHub)

This hosts the full app — shared data, view/edit roles, and invite emails — on
Render's free tier, deploying automatically every time you push to GitHub.

Locally nothing changes: `python manage.py runserver 5599` still uses SQLite in
`./data`. In the cloud it switches to a free managed **Postgres** (so your data
survives redeploys), driven entirely by environment variables.

## 1. Push this repo to GitHub
```bash
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```
(The repo is already initialised with an initial commit.)

## 2. Create the services on Render
1. Go to <https://dashboard.render.com> → **New → Blueprint**.
2. Connect your GitHub and pick this repo. Render reads [`render.yaml`](render.yaml)
   and provisions **two** things: the web service + a free Postgres database.
3. Click **Apply**. First build runs `pip install` + `migrate`, then starts
   gunicorn. `SECRET_KEY` is auto-generated; `DATABASE_URL` is wired in for you.

## 3. (Optional) Turn on invite emails
In the web service → **Environment**, set:
- `EMAIL_HOST_USER` — your Gmail address
- `EMAIL_HOST_PASSWORD` — a 16-char Gmail [App Password](https://myaccount.google.com/apppasswords) (needs 2-Step Verification)
- `DEFAULT_FROM_EMAIL` — e.g. `Backstory <you@gmail.com>`

Save → Render redeploys. The **Email** button in Share now sends real mail.
Leave these unset and invites just log to the server console (the app says so).

## 4. Open it
Render gives you a URL like `https://backstory.onrender.com`. Open it, and use
**Share** to invite people as Editor / Viewer.

---

### Notes
- **Free tier sleeps** after ~15 min idle; the first request then takes ~30s to wake.
- **Updates**: just `git push` — Render redeploys automatically.
- **Data lives in Postgres** on Render (not the SQLite file). To inspect it, use the
  database's connection info from the Render dashboard.
- Everything is env-driven in [`backstory_server/settings.py`](backstory_server/settings.py),
  so no secrets are committed. `.env` and `data/` are gitignored.
