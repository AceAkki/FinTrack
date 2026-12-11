# Expense Tracker (Expo / React Native, Android)

Your Excel tracker as an app: add entries, dashboard with charts, monthly summary with carry-forward balance,
budgets, accounts (banks, cash, wallets, credit cards) and transfers, investments, split bills, recurring entries,
Excel import/export, backup, app lock and budget alerts. Everything is stored on the phone (SQLite).

## Run it
```bash
npm install
npx expo start          # scan the QR code with Expo Go, or press "a" for an emulator
```
Expo Go is enough for everything except budget notifications (Android Expo Go no longer supports them).
For those, use a development build: `npx expo run:android` (needs Android Studio) or the EAS build below.

## Build an APK to install on your phone
```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview     # produces an .apk you can download and install
```
Change `android.package` in `app.json` (now `com.yourname.expensetracker`) to your own id before the first build.

## First use
1. More → Import / Export → **Import Excel file** and pick your tracker (the .xlsx with the Transactions, Categories,
   Accounts, Investments and Budget sheets). Choose *Replace all*.
2. More → Settings: check the tracking start date. More → Accounts: check opening balances.
3. Back to Excel when you want: **Export to Excel** gives the same columns as your Transactions sheet
   (paste A to J into A to J, and Account / To Account into O / P).

## Rules (same as the workbook)
- One row per entry. Amount = full amount paid. Others' Share = what others owe you. My Amount = Amount - Share (reports use this).
- Transfers (main category Transfers) never count as income or expense. Account = from, To Account = to; leave one blank
  when the other side is not yours (lent / received back).
- Lent to Someone counts as money owed to you until paid back; Received Back from Someone reduces it.
- Entries with no account count in the first (default) account.
- Investments link to entries by name: Investment entries and Income (interest) entries must use the investment's name as Description.

## Check the numbers
`npx tsx scripts/check.ts path/to/Tracker.xlsx` imports a workbook with the app's own code and prints the yearly totals,
balances and net worth so you can compare them with Excel.

## Layout
- `src/db.ts` SQLite schema and queries · `src/calc.ts` all calculations · `src/xlsx.ts` Excel import/export
- `src/store.tsx` app state · `src/screens/*` the screens · `src/ui.tsx` shared components and charts
