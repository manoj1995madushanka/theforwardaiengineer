# 5. Deployment and operations

How the site gets onto Heroku and theforwardaiengineer.tech, and how to keep it running. Commands that create paid resources, change DNS or touch production are run by Manoj, or by an agent only after he says yes.

## Costs and dates

| Item | Cost | Notes |
| --- | --- | --- |
| Heroku Basic dyno | $7 a month | Always on, 0.5 GB memory. Eco ($5) sleeps after 30 minutes, so the first visitor waits |
| Heroku Postgres Essential-0 | $5 a month | 1 GB, 20 connections, no fork or rollback: backups are the only copy |
| GitHub Student credit | −$13 a month | 24 months, $312 in all. Unused credit doesn't carry over, it can't be renewed, and it doesn't cover third-party add-ons |
| Cloudflare DNS | Free | Needed for the root domain, see below |
| Domain | Paid until 2027-12-06 | Renewal at Namify: price not published. Other registrars list .tech at $61 to $104 a year |

Heroku's post of 2026-02-06 says customers who pay by card see "no changes to pricing, billing, service, or day-to-day usage". Nothing in the app ties it to Heroku; see "Leaving Heroku".

## 0. Before the first deploy (Manoj, once)

1. Node 26: `nvm install 26 && nvm alias default 26`. This machine has only Node 25, which Nest's generators don't support.
2. GitHub CLI: `gh auth login`. The saved token no longer works.
3. Heroku CLI: `brew install heroku/brew/heroku`, then `heroku login`.
4. Start Docker Desktop, for the local database.
5. In the Heroku dashboard, check under Billing that the student credit is on the account.
6. Choose the admin password: 12 characters or more, kept in a password manager.

## 1. First deploy (task T05)

Run these in the repository after `npm install && npm run build`, which `admin:hash` needs.

```sh
APP=forward-ai-engineer            # any free name. Heroku adds a random suffix to the address: forward-ai-engineer-afee87d457a1.herokuapp.com
heroku create $APP --region eu     # Europe: closer to Colombo than the US region. The region can't be changed later
heroku addons:create heroku-postgresql:essential-0 --app $APP
heroku config:set DATABASE_SSL=true SESSION_SECRET="$(openssl rand -base64 48)" --app $APP
read -rs PW && heroku config:set ADMIN_PASSWORD_HASH="$(printf %s "$PW" | npm run -s admin:hash -w @portfolio/api)" --app $APP; unset PW
heroku config:set SITE_URL="$(heroku info --app $APP --shell | sed -n 's/^web_url=//p' | sed 's#/$##')" --app $APP
```

Then, in the Heroku dashboard: open the app, then the Deploy tab. Connect GitHub and pick the repository. Under automatic deploys, choose `main`, tick "Wait for CI to pass before deploy", and enable them. Press "Deploy Branch" once for the first release.

Heroku's build runs `npm ci` and the root `build` script, then removes devDependencies. The Procfile then runs:

- `release: npm run db:migrate`. If it fails, the new release is not used and the old one keeps serving.
- `web: node apps/api/dist/main.js`.

After the first release:

```sh
heroku ps:type web=basic --app $APP      # always on; run it even if it already says Basic
heroku run npm run db:seed --app $APP    # categories and projects, once. Safe to repeat: it fills only empty tables
heroku pg:backups:schedule DATABASE_URL --at '02:00 Asia/Colombo' --app $APP
curl -s "$(heroku info --app $APP --shell | sed -n 's/^web_url=//p')api/health"   # {"ok":true}
```

If `heroku run` fails with `getaddrinfo ENOTFOUND ...rendezvous.runtime.heroku.com` (it did on 2026-12-23), use `heroku run:detached npm run db:seed --app $APP` and read the result with `heroku logs --app $APP --dyno run`.

Heroku's documentation describes "Wait for CI" in terms of commit statuses, and GitHub Actions reports its results as checks. On the first push to `main`, check the dashboard's Activity tab: the build should start only after GitHub shows CI passed. If it starts earlier, turn automatic deploys off and press "Deploy Branch" by hand after CI passes.

## 2. Domain and HTTPS (task T19)

Namify's DNS offers A, AAAA, CNAME, MX, NS, TXT, SRV and SOA records, but no ALIAS or ANAME. Heroku has no fixed IP addresses for an A record, so Namify can't point `theforwardaiengineer.tech` itself at Heroku. Its help pages say a CNAME can go on the root, but it refused one on 2026-12-25 ("Failed to add the record"). Cloudflare's free DNS can: it follows a CNAME at the root ("CNAME flattening"). The domain stays registered at Namify.

1. Add both names to Heroku and note each one's DNS target:

   ```sh
   heroku domains:add theforwardaiengineer.tech --app $APP
   heroku domains:add www.theforwardaiengineer.tech --app $APP
   heroku domains --app $APP          # the "DNS Target" column, ending in herokudns.com
   ```

2. In Cloudflare (free account): choose "Onboard a domain", enter `theforwardaiengineer.tech`, pick the Free plan. It may import existing records, and marks them as proxied. Make sure there are exactly these two, both with Proxy status **DNS only** (grey cloud):
   - `CNAME @` → the root domain's DNS target
   - `CNAME www` → the www DNS target

   Cloudflare then shows two nameservers.

3. At Namify: My Account → Your domains → Manage → DNS tab → Nameservers → Edit nameservers → Custom nameservers. Paste Cloudflare's two nameservers exactly, then Save. DNSSEC is off, as it must be for this change. It was unsigned when checked on 2026-12-22.
4. Wait for Cloudflare's "active" email. Cloudflare says up to 24 hours; Namify says 24 to 48. Check with `dig ns theforwardaiengineer.tech @1.1.1.1 +short`.
5. Turn on certificates and wait until both names show "Cert issued", usually 45 to 60 minutes:

   ```sh
   heroku certs:auto:enable --app $APP
   heroku certs:auto --app $APP
   ```

6. Make the domain canonical. From then on the app sends the herokuapp.com address, `www` and plain http to it with a 301:

   ```sh
   heroku config:set SITE_URL=https://theforwardaiengineer.tech --app $APP
   for u in http://theforwardaiengineer.tech https://www.theforwardaiengineer.tech "$(heroku info --app $APP --shell | sed -n 's/^web_url=//p')"; do
     curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" "$u"; done   # each: 301 https://theforwardaiengineer.tech/
   ```

Why DNS only: proxied records would put Cloudflare's certificate in front of Heroku's. Cloudflare's own Heroku guide pairs that with its "Flexible" mode, where the hop from Cloudflare to Heroku is not encrypted. With DNS only, visitors connect straight to Heroku, which holds the certificate and renews it.

Optional: Cloudflare Email Routing (free) can forward `hello@theforwardaiengineer.tech` to Gmail. It adds its own MX and TXT records. If it's set up, change `email` in `profile.json`.

## 3. Backups and restore

- Daily backups at 02:00 Colombo time; Heroku keeps 7 daily and 5 manual. Heroku doesn't send an email when a backup fails, so check monthly with `heroku pg:backups --app $APP`.
- Before a risky change: `heroku pg:backups:capture --app $APP`.
- Keep an offline copy now and then: `heroku pg:backups:download --app $APP`.
- To restore, which overwrites the whole database: `heroku pg:backups:restore <backup-id> DATABASE_URL --app $APP`.

## 4. Releases, rollback and logs

- List releases: `heroku releases --app $APP`. Logs: `heroku logs --tail --app $APP`.
- `heroku rollback v<N> --app $APP` brings back the code and config vars of release N. It does **not** undo database changes, which is why migrations only add (see [2-architecture.md](2-architecture.md), "Development"). Heroku recommends fixing code with `git revert` and a new deploy, and keeping rollback for configuration mistakes.
- Old releases expire and can't be rolled back to. Heroku: "Releases older than 30 days and beyond the 20 most recent are destroyed."

## 5. Leaving Heroku

The app needs only Node.js 26, PostgreSQL and the seven settings in [2-architecture.md](2-architecture.md). To move it:

1. Create PostgreSQL on the new host and restore the latest dump: `pg_restore --no-owner -d <new DATABASE_URL> latest.dump`.
2. Build with `npm ci && npm run build`, run `npm run db:migrate`, and start `node apps/api/dist/main.js` with the same settings.
3. In Cloudflare, point the two CNAME records at the new host.
