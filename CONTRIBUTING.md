# Contributing to Reconcile: Tower Defense

Thanks for helping. Please keep each pull request to one idea, and say in it what changed, why, how you tested it and what you didn't test.

## Building and testing

```bash
npm ci
npm run build          # writes reconcile.html and reconcile-open.html
npm run check          # fails if the built files are out of date
npm test               # rules tests in Node
npm run test:browser   # browser checks in headless Chrome (set CHROME_PATH if Chrome isn't at /usr/bin/google-chrome-stable)
```

Commit the rebuilt HTML files with your change. CI runs all of this on every pull request. The repo layout is in [`docs/development.md`](docs/development.md), and the full rules in [`docs/playing.md`](docs/playing.md).

## House rules

- One offline HTML file per edition: no network calls, tracking, external scripts or web fonts from a server.
- Keyboard, touch and gamepad all work. L switches light and dark, M pauses motion, and `prefers-reduced-motion` is respected.
- Original art, music and levels only. Don't recreate another game.
- Red Hat logos appear only in the Red Hat edition, from the official files in `brand/`, unaltered. The general edition shows none; the build fails if it does.
- Every technical fact is checked against official Kubernetes or OpenShift documentation and listed with its source in `docs/facts.md`. Never invent facts, links, version numbers or test results.
- A mistake gets a "why" card that stays at least 5 seconds with play paused, and the lesson survives Easy mode and booth mode.
- Never commit secrets, tokens, keys, passwords, `.env` files, real host names, internal URLs, private IP addresses or real people's names.
- Don't add tool or agent attribution to commits or pull requests.
