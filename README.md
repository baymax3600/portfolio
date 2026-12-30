# Rahul Sarkar: portfolio site

Live at **https://rahulsarkar.cloud**

A single-page site in plain HTML, CSS and JavaScript. It has no build step and no package dependencies. The only external request is for Google Fonts.

| Part | Service |
|---|---|
| Code | GitHub, [`baymax3600/portfolio`](https://github.com/baymax3600/portfolio), branch `main` |
| Hosting | GitHub Pages, published from `/ (root)` |
| Domain and DNS | `rahulsarkar.cloud`, DNS managed in Hostinger |
| HTTPS | Certificate issued and renewed by GitHub Pages |

> **Everything in this repository is public**, including this file and the email address on each commit. Don't commit passwords, keys or internal work material.

## Files

| File | What it holds |
|---|---|
| `index.html` | All page text and links |
| `styles.css` | Layout and colours (variables are at the top, under `:root`) |
| `script.js` | Menu, heading "decode" effect, scroll effects, card tilt, pause button |
| `cluster.js` | The animated Kafka and OpenSearch simulation in the header. It uses no live data |
| `CNAME` | The custom domain. GitHub created it; don't delete or edit it |

## Run locally

Open `index.html` in a browser, or start a server that only your computer can reach:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open http://127.0.0.1:8000 and press Ctrl+C to stop.

## Update the site

```bash
git pull                      # get any changes made on GitHub
# edit the files and check them locally
git status                    # see what changed
git add <files you changed>
git commit -m "Describe the change"
git push
```

GitHub publishes the change in a few minutes. Pages are cached for 10 minutes, so reload again later if you still see the old version.

### Editing tips

- **Add a job:** copy an `<li>` inside `<ol class="timeline">`.
- **Add a certification:** copy an `<li>` inside `<ul class="badges">`.
- **Animations:** `data-reveal` fades an element in on scroll. `data-decode` scrambles a heading into place.
- Keep `data-decode` headings as plain text. The animation removes any tags inside them.
- The pause button stops all motion. Visitors whose system asks for reduced motion start with it paused.

### Undo the last change

```bash
git revert --no-edit HEAD
git push
```

## How it was set up

Follow these steps to rebuild the setup or to move to another domain.

### 1. Push the code

Create a public repository on GitHub without a README, then:

```bash
git init -b main
git add index.html styles.css cluster.js script.js
git commit -m "Add portfolio site"
git remote add origin https://github.com/baymax3600/portfolio.git
git push -u origin main
```

### 2. Turn on GitHub Pages

Repository **Settings → Pages**: choose **Deploy from a branch**, then `main` and `/ (root)`.

### 3. Verify the domain

This stops other GitHub users from publishing a site on your domain.

1. **Profile** Settings → Pages → **Add a domain** → `rahulsarkar.cloud`.
2. In Hostinger (Domains → `rahulsarkar.cloud` → DNS / Nameservers), add the TXT record GitHub shows. The name is `_github-pages-challenge-baymax3600`.
3. Click **Verify**. Keep the TXT record permanently.

### 4. Add the custom domain

Repository **Settings → Pages → Custom domain** → `rahulsarkar.cloud` → **Save**. Then run `git pull` to download the `CNAME` file.

### 5. Point DNS at GitHub

Remove the old `@` record (the Hostinger default pointed to `2.57.91.91`), then set:

| Type | Name | Value |
|---|---|---|
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| CNAME | `www` | `baymax3600.github.io` |
| TXT | `_github-pages-challenge-baymax3600` | the code from step 3 |

Leave the existing `MX` record as it is. IPv6 (`AAAA`) records are optional and not set; [GitHub lists the addresses](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).

### 6. Turn on HTTPS

Repository **Settings → Pages** → tick **Enforce HTTPS**.

## Check that everything works

```bash
dig rahulsarkar.cloud A +short                  # the four 185.199.x.153 addresses
dig www.rahulsarkar.cloud CNAME +short          # baymax3600.github.io.
curl -sI http://rahulsarkar.cloud | head -1     # 301 Moved Permanently
curl -sI https://rahulsarkar.cloud | head -1    # 200
curl -sI https://www.rahulsarkar.cloud | head -1  # 301
```

## Troubleshooting

| What you see | Cause and fix |
|---|---|
| `Domain does not resolve to the GitHub Pages server (NotServedByPagesError)` | DNS points somewhere else. Set the records in step 5, then click **Check again** |
| `http://` returns `200` instead of `301` | **Enforce HTTPS** is off, or the old response is still cached. Tick it and wait 10 minutes |
| **Enforce HTTPS** is greyed out | The certificate is still being issued. This can take up to 24 hours |
| `git push` is rejected | GitHub has commits you don't, such as a `CNAME` change. Run `git pull --rebase`, then push |
| The custom domain disappeared | The `CNAME` file was deleted. Add the domain again (step 4) |

## Taking the site down

Remove the `A` and `www` records in Hostinger when you turn off GitHub Pages, so the domain doesn't point at a site that isn't there. Keep the TXT record while you own the domain.
