# Local development

From the monorepo root, with Node 22 and pnpm through corepack:

```bash
corepack pnpm install
```

```bash
corepack pnpm dev:manage
```

Open `http://localhost:3800`. To sign in, run the platform beside it (`corepack pnpm dev:workspace`); its sign-in codes are
printed by the accounts Worker. A person needs an account: livemanage has no guests.
