# Tavo

Tavo is a to-do web app with email/password, Google, and GitHub sign-in, private lists, and tasks that sync across devices. Users can create, rename, and delete lists, then add, edit, complete, reopen, and delete tasks. Each list shows its open count. Tavo also supports due dates, priorities, filtering, keyboard and drag-and-drop ordering, dark mode, and optional sharing with separate viewer and editor permissions.

## Warm-up exercise submission

- [Live app](https://instiserve.org/tavo)
- [Public GitHub repository](https://github.com/ArkHimar/instiserve) · [Tavo source folder](https://github.com/ArkHimar/instiserve/tree/docs/design-system-audit/tavo)
- [README and local setup](#run-locally)
- [38-second demo video (MP4)](Tavo-demo.mp4)

### Live sign-in options

On the [live sign-in page](https://instiserve.org/tavo/login), choose **Continue with Google** or **Continue with GitHub** to create or access your own Tavo account. New accounts need a verified email from the provider. If you already use Tavo with a password, sign in first and connect a provider with the same verified email under **Settings → Security** to keep your existing lists.

### Judge demo account

| Sign-in field | Value |
| --- | --- |
| Email | `demo@tavo.app` |
| Password | `TavoDemo!2026` |

On the live sign-in page, select **Fill demo credentials**, then **Log in**. Open **Work priorities** to see both open and completed tasks. The demo account is shared. Use your own account for private tasks.

## Stack and hosting

- Next.js 16 App Router, React 19, TypeScript, and Tailwind CSS 4.
- PostgreSQL and Prisma for accounts, sessions, lists, and tasks.
- Argon2id password hashes and server-side checks for ownership and share permissions.
- Vercel hosts the public app at `/tavo`, with Neon supplying the production database.

## Run locally

You need Node.js 22 or 24 and a PostgreSQL database. Use a disposable local database if you want to load the optional demo fixtures.

```bash
git clone https://github.com/ArkHimar/instiserve.git
cd instiserve/tavo
npm ci
cp .env.example .env
# Set DATABASE_URL to your local database. Leave BASE_PATH empty.
npm run db:push
npm run db:seed   # optional. Replaces this database's demo fixtures.
npm run dev -- --port 3157
```

Open [localhost:3157](http://localhost:3157). For a production-style build, use `npm run build` and `npm start -- --port 3157`. Set `BASE_PATH=/tavo` before building if deploying under that path.

## Configure Google and GitHub for your own deployment

Create a [Google web OAuth client](https://developers.google.com/identity/protocols/oauth2/web-server) and a [GitHub OAuth app](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app). Set the callback URLs exactly as shown.

| Provider | Production callback | Local callback |
| --- | --- | --- |
| Google | `https://instiserve.org/tavo/oauth/google/callback` | `http://localhost:3157/oauth/google/callback` |
| GitHub | `https://instiserve.org/tavo/oauth/github/callback` | `http://localhost:3157/oauth/github/callback` |

Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` for Google, and `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` for GitHub. Use `.env` locally or production environment variables in the Tavo Vercel project. Set `APP_URL=https://instiserve.org` and `BASE_PATH=/tavo` in production. Apply the updated Prisma schema before deploying an app with either provider enabled.

The sign-in and sign-up pages show each provider once its credentials are configured.

## Checks

```bash
npm run typecheck
npm run lint
TEST_DATABASE_URL='postgresql://USER:PASSWORD@127.0.0.1:5432/tavo_test?schema=public' npm test
```

Point `TEST_DATABASE_URL` at a separate, disposable database. The integration tests reset its schema. The suite covers authentication, session handling, ownership, and sharing permissions.

## Known limitations

- Rate limits are per process. A multi-instance deployment would need a shared rate limiter.
- Password-reset emails for password-based accounts require `SMTP_URL`. The app logs reset URLs on the server, so restrict log access.
- Schema setup uses `prisma db push`. This copy does not include a versioned migration history.
