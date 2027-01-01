# GroupSplit

[![CI](https://github.com/huzeir2k/groupsplit-app/actions/workflows/ci.yml/badge.svg)](https://github.com/huzeir2k/groupsplit-app/actions/workflows/ci.yml)

Split shared expenses with housemates, trips or any group. Add the people you share costs with, log who paid for what, and GroupSplit works out who owes whom.

- Equal, exact-amount or percentage splits, among everyone or just some members
- Live balances per member and suggested payments to settle up
- Record payments, edit or delete expenses
- Multiple groups, each with its own currency
- Works offline, with no account. Other members don't need the app
- Optionally share a group, so everyone can edit it from their own phone (needs a Supabase project, see [SETUP.md](SETUP.md))

## Run it

```bash
npm install
npx expo start        # then press a (Android), i (iOS) or w (web)
```

## Test

```bash
npm test              # unit tests
npm run test:db       # server rules, in an in-memory Postgres
npx tsc --noEmit      # type-check
npm run lint
```

See [SETUP.md](SETUP.md) for how the code is organised.
