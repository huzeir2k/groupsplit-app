# GroupSplit: code guide

## Stack
Expo SDK 54 · expo-router · React 19 / React Native 0.81 · TypeScript · AsyncStorage · Jest (`jest-expo`)

Styling uses `StyleSheet`. Shared colours and styles are in `src/theme.ts`. NativeWind is installed but not used yet.

## Structure

```
app/                         # expo-router routes
├── _layout.tsx              # Root Stack inside <AppProvider>
├── index.tsx                # Startup gate: spinner → /onboarding or /(tabs)/dashboard
├── onboarding.tsx           # Your name → create first group
├── (tabs)/
│   ├── _layout.tsx          # Bottom tabs (expo-router <Tabs>)
│   ├── dashboard.tsx        # Totals, balances, recent expenses, Settle Up
│   ├── expenses.tsx         # Full expense list
│   ├── add-expense.tsx      # Wraps <ExpenseForm>
│   └── members.tsx          # Member list, add/remove offline members
├── expense/[id].tsx         # Edit / delete an expense
├── settle-up.tsx            # Suggested payments + payment history (modal)
└── groups.tsx               # Switch or create groups (modal)

components/
├── ExpenseForm.tsx          # Add/edit form: payer, equal/exact/% split, member subset
├── CreateGroupForm.tsx      # Group name + currency (used by onboarding and groups)
├── PickerModal.tsx          # Bottom-sheet list picker
└── ScreenHeader.tsx         # Safe-area header for tab screens

src/
├── types/index.ts           # Data model (shaped for a future Supabase schema)
├── context/AppContext.tsx   # Reducer state + actions, persisted to AsyncStorage
├── services/storage.ts      # AsyncStorage collections
├── hooks/useApp.ts          # Selectors: members, expenses, balances, transactions…
├── utils/calculations.ts    # Split, balance and settlement math (in integer cents)
├── utils/currencies.ts      # Supported currencies
├── utils/alerts.ts          # Alerts/confirms that also work on web
└── theme.ts                 # Colours + shared styles
```

## Data model in brief
- **User**: either the device owner, or an *offline member* (`is_offline: true`) added by name only.
- **Expense**: `paid_by` is who paid, `split_type` is `equal | exact | percent`, and `created_by` is who entered it.
- **Split**: one row per member per expense; `share_amount` is that member's share.
- **Transaction**: a settle-up payment from `user_id` to `to_user_id`.

Balance for a member = what they paid − their shares + payments they sent − payments they received. A positive balance means they are owed money. `calculateSettlements` turns balances into a short list of payments.

When the app loads, older saved data is migrated: `paid_by` falls back to `created_by`, and `split_type` defaults to `equal`.

## Not done yet
- **Sync / real invites (Supabase).** Everything is stored on one device today. The `Invite` type, its storage functions and `generateInviteCode` are kept for this, but aren't in the UI.
- Recurring expenses (`Expense.recurrence` exists but is unused).
