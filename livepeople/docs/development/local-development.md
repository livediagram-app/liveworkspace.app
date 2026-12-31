# Local development

From the monorepo root, with Node 22 and pnpm through corepack:

```bash
corepack pnpm install
```

```bash
corepack pnpm dev:people
```

Open `http://localhost:3800`. To sign in, run the platform beside it (`corepack pnpm dev:workspace`); its sign-in codes are
printed by the accounts Worker. A person needs an account: livepeople has no guests.
