# GroupSplit: code guide

## Stack
Expo SDK 54 · expo-router · React 19 / React Native 0.81 · TypeScript · AsyncStorage · Supabase (optional) · Jest

Styling uses `StyleSheet`. Shared colours and styles are in `src/theme.ts`. NativeWind is installed but not used.

## Where things are

```
app/                        # expo-router screens
├── index, onboarding       # First run
├── (tabs)/                 # Dashboard, Expenses, Add, Members
├── expense/[id], payment, settle-up
├── groups, group/[id], profile
└── account, join           # Shared groups

components/                 # Forms, fields and cards used by the screens
src/context/AppContext      # State and every action that edits data
src/context/SyncContext     # Sign-in, and when to sync
src/services/storage        # Saving on the device
src/services/sync           # Sending changes and fetching groups
src/utils/changes           # How an edit is applied, and the outbox
src/utils/migrate           # Upgrades data saved by older versions
src/utils/calculations      # Split, balance and settlement math
supabase/migrations         # Server tables, access rules and functions
supabase/tests              # Tests for those, run in an in-memory Postgres
```

## How saving works
Every edit is a `Change`. `storage.save()` writes it first, one save at a time, and only then does the same change update the screen. If saving fails, the user is told and nothing changes.

Money math uses whole cents (whole yen for JPY). A balance is what someone paid, minus their shares, plus payments sent, minus payments received.

## How shared groups work
- The device's storage is always what the screens read, so everything works offline.
- An edit to a shared group is also added to the **outbox**, in the same write. Sync sends the outbox in order, then downloads every shared group and puts unsent edits back on top.
- The last edit to reach the server wins. An expense and its splits count as one item, and a delete beats an edit.
- If the server refuses a change, it stays in the outbox with the reason until the user picks Retry or Discard.
- "You" can be a different member in each shared group. Use `useMyMemberId()`, not `currentUser.id`.
- Apps can't write to the tables. They call functions such as `apply_change`, which check access and that shares add up.

## Turning on shared groups
1. Create a Supabase project and apply `supabase/migrations/` (`npx supabase link`, then `npx supabase db push`, or paste the file into the SQL editor).
2. In **Authentication → Email templates**, put `{{ .Token }}` in both the *Magic Link* and *Confirm signup* templates. Otherwise the emails contain a link instead of a code.
3. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key. Restart Expo with `npx expo start --clear`.
4. Before real users sign in, connect an email service under **Authentication → SMTP**. The built-in one is only for testing.

## Not done yet
- Recurring expenses (`Expense.recurrence` exists but is unused).
