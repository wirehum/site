# wirehum.com

The Wirehum company website: a dusk sky crossed by wires, the company name, one line about what we do, and a list of our apps. Each app links to its own site, which holds everything about it, including its privacy policy. The registered company details are in every page's footer.

It's built for speed. Each page is one HTML file with its CSS, script and font inlined, so a visit is a single request of about 29 KB, with no third-party scripts. The text is plain HTML, so it shows before the script runs.

## Layout

- `site.config.mjs` holds the company details: name, contact email, and the registered name, number, place of registration and registered office that UK law requires on a company's website. It also lists the apps.
- **To add an app**, put a square SVG of its icon in `src/apps/` and add its name, tagline, URL and icon to `apps` in `site.config.mjs`.
- `src/pages/` has the home page and the 404 page, each an HTML fragment starting with a JSON comment (path, title, description). `{{name}}`, `{{email}}` and `{{apps}}` are filled in by the build.
- `src/wire.js` draws the home page's wires, swallows and horizon as SVG:
  - Each wire is a small string simulation. A pointer crossing it, or a tap on it, sends a ripple along it that bounces off the ends and fades.
  - Birds take off when a ripple reaches them, leave the screen, and come back to a free spot 4 to 11 seconds later. If their wire is flicked as they come in to land, they turn away. Left alone, a bird turns round or moves along every few seconds.
  - Frames are only drawn while something is moving.
  - It honours `prefers-reduced-motion` by keeping everything still.
- `src/*.css` is inlined into each page: `base.css` everywhere, `home.css` on the home page, `doc.css` on the 404 page.
- `src/fonts/` has Cabin, cut down to the Latin characters the site uses, and its licence (SIL Open Font License). A character outside that set falls back to a system font.
- `static/` is copied as is. `favicon.svg` is the Echo mark tuned for tab sizes, and `apple-touch-icon.png` is for iPhone home screens.
- `brand/` holds the master logo files and isn't published: `mark.svg` for dark backgrounds, `mark-on-light.svg` for light ones, and `avatar.svg` with `avatar.png` (500 px), the GitHub organisation's avatar.
- `build.mjs` writes everything to `dist/`, along with `sitemap.xml`, `robots.txt` and `.well-known/security.txt` (its expiry rolls forward on every build). GitHub Pages can't set response headers, so each page carries a Content Security Policy in a meta tag that allows only its own inlined script and styles, by hash. Any inline `style="…"` attribute will be blocked, so use classes.
- `serve.mjs` serves `dist/` locally the way GitHub Pages does, including the 404 page.
- `.github/workflows/pages.yml` builds and publishes the site.

## Commands

There's nothing to install: the build and the local server use only Node (22 or later).

```sh
npm run dev      # build, then serve at http://localhost:8787
npm run build    # build only
```

Every push to `main` deploys, through GitHub Actions to GitHub Pages.

## Hosting

GitHub Pages serves the site at `wirehum.com`, and `www.wirehum.com` redirects to it. The domain is registered at Porkbun, which also runs its DNS and forwards `hello@wirehum.com`.

GitHub Pages is free for public repos. On the organisation's Free plan, a private repo can't publish to Pages, so this repo is public. Nothing in it is secret: the company details are on the site anyway.

### Connecting wirehum.com (one-off)

1. **Verify the domain for the organisation.** On GitHub, go to the `wirehum` organisation's *Settings*, then *Pages*, then *Add a domain*, and enter `wirehum.com`. GitHub shows a `TXT` record named `_github-pages-challenge-wirehum`. Add it in Porkbun (step 4 explains where), wait a few minutes, then press *Verify*. This stops anyone else's repo from claiming the domain.
2. **Make the repo public:** `gh repo edit wirehum/site --visibility public --accept-visibility-change-consequences`. Alternatively, keep it private and move the organisation to GitHub Team (about $4 a month per member).
3. **Turn on Pages.** In this repo, go to *Settings*, then *Pages*, and under *Build and deployment* set *Source* to **GitHub Actions**. Then open *Actions*, find *Deploy to GitHub Pages*, and press *Run workflow*. Once it's green, the site is live at `https://wirehum.github.io/site/`. Only the tab icon is missing there, because it's linked from the site's root.
4. **Point the domain at GitHub.** In Porkbun, go to *Domain Management*, then *wirehum.com*, then *DNS*.
   - **Delete** Porkbun's parking records: the `ALIAS` or `A` records for the bare domain, and the `CNAME` records for `www` and `*` that point at `*.porkbun.com`. Don't touch the `MX` records or the `TXT` record that starts `v=spf1`: they're the email forwarding.
   - **Add** these records. Leave the host blank for the bare domain.

     | Type | Host | Answer |
     |---|---|---|
     | A | | `185.199.108.153` |
     | A | | `185.199.109.153` |
     | A | | `185.199.110.153` |
     | A | | `185.199.111.153` |
     | AAAA | | `2606:50c0:8000::153` |
     | AAAA | | `2606:50c0:8001::153` |
     | AAAA | | `2606:50c0:8002::153` |
     | AAAA | | `2606:50c0:8003::153` |
     | CNAME | `www` | `wirehum.github.io` |
5. **Set the custom domain.** Back in the repo's *Settings*, then *Pages*, enter `wirehum.com` under *Custom domain* and save. Once the DNS check passes, tick **Enforce HTTPS**. The certificate can take up to an hour to arrive, and the box stays greyed out until it does. GitHub redirects `www.wirehum.com` to `wirehum.com` itself.
6. **Email.** In Porkbun, go to *Email*, then *Email Forwarding* for wirehum.com, and forward `hello` to your own inbox. Porkbun's forwarding only receives mail. To reply from `hello@wirehum.com` later, move to a mailbox provider such as Fastmail or iCloud+ custom domains. That replaces the `MX` records, and needs the provider's DKIM and DMARC records too.
7. **Check:** `https://wirehum.com` loads, `http://` and `www.` both end up there, and a test email to `hello@wirehum.com` arrives.
