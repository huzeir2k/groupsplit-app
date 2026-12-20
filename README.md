# GroupSplit

Split shared expenses with housemates, trips or any group. Add the people you share costs with, log who paid for what, and GroupSplit works out who owes whom.

- Equal, exact-amount or percentage splits, among everyone or just some members
- Live balances per member and suggested payments to settle up
- Record payments, edit or delete expenses
- Multiple groups, each with its own currency
- Works offline. Data is stored on the device, and other members don't need the app

## Run it

```bash
npm install
npx expo start        # then press a (Android), i (iOS) or w (web)
```

## Test

```bash
npm test              # unit tests for the split/balance math
npx tsc --noEmit      # type-check
npm run lint
```

See [SETUP.md](SETUP.md) for how the code is organised.
