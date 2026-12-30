<p align="center">
  <img src="docs/images/hero.webp" alt="FinTrack: the Stats, Home and Savings goals screens side by side" width="100%">
</p>

# FinTrack

FinTrack is a personal money tracker for Android. You type in what you spend, earn, invest, lend and borrow, and it
works out the rest: what is safe to spend this month, when the card bill is due, how much of a loan is left, and who
still owes you money.

There is no account to create and no bank login. Everything is stored in a database on your phone and leaves it only
when you export or back it up. Amounts are in rupees (₹).

**Jump to:** [Screens](#screens) · [What it does](#what-it-does) · [Reminders](#reminders) · [Backups](#backups) ·
[First use](#first-use) · [Run and build](#run-and-build) · [How amounts are counted](#how-amounts-are-counted) ·
[Code layout](#code-layout)

## Screens

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/images/home.webp" alt="Home screen with balance, accounts, safe to spend and savings goals" width="240"><br><b>Home</b><br>Balance, accounts and what is safe to spend</td>
    <td align="center" width="33%"><img src="docs/images/add.webp" alt="New expense screen with amount, category and sub category" width="240"><br><b>Add</b><br>Amount, category, save</td>
    <td align="center" width="33%"><img src="docs/images/entries.webp" alt="Entries screen with opening and closing balance and entries grouped by day" width="240"><br><b>Entries</b><br>Grouped by day, with search and filters</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/accounts.webp" alt="Accounts screen with net worth and a credit card bill" width="240"><br><b>Accounts</b><br>Net worth and card bills</td>
    <td align="center"><img src="docs/images/tags.webp" alt="Tag screen showing what a trip to Goa cost, by category" width="240"><br><b>Tags</b><br>What one trip or event cost</td>
    <td align="center"><img src="docs/images/home-dark.webp" alt="Home screen in the dark theme" width="240"><br><b>Dark theme</b><br>Or follow the phone's setting</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/stats.webp" alt="Stats screen with yearly totals and a monthly chart" width="240"><br><b>Stats</b><br>The year, month by month</td>
    <td align="center"><img src="docs/images/goals.webp" alt="Savings goals screen with a monthly target and two goals" width="240"><br><b>Goals</b><br>Savings target and progress</td>
    <td align="center"><img src="docs/images/loans.webp" alt="Loans screen with the balance left and the next EMI" width="240"><br><b>Loans & EMIs</b><br>What is left and when it ends</td>
  </tr>
</table>

<sub>All names and amounts in these pictures are made up.</sub>

## What it does

**Every day**
- Add expenses, income, investments and transfers, with categories and sub categories you can change.
- Split a bill: enter the full amount and what others owe you. Reports count only your share.
- Save rent, salary, SIPs and subscriptions as recurring entries and add them in one tap.
- Long-press the app icon for *Add expense*, *Add income* and your last three recurring entries.
- Search by text, `#tag`, amount or date. `over 5000`, `last 90 days` and `4 may 2024` all work.

**Planning**
- **Safe to spend:** the money you have now, minus this month's remaining bills, card dues, savings goals and savings
  target, split over the days left.
- **Budgets** for each category, with an alert at 80% and when you go over.
- **Savings goals** with a target date and how much to put aside each month, plus a wish list.

**What you own and owe**
- Banks, cash, wallets and credit cards, with net worth across all of them.
- Credit cards: statement date, due date, billed and unbilled amounts, and limit left.
- Loans and EMIs: balance left, EMIs left, and interest against principal.
- Money lent and borrowed, tracked until it is paid back.
- Investments, with interest received and returns.

**Your data**
- Import from and export to Excel.
- Match a bank statement against your entries to fill in payment methods and find what you missed.
- App lock with fingerprint, face or the phone's lock.

## Reminders

<img src="docs/images/reminders.webp" alt="Settings screen with the daily log reminder, card bill reminder and backup reminder" width="260" align="right">

| Reminder | When it comes |
|---|---|
| Daily log | Up to 4 times a day, on the weekdays you pick |
| Credit card bills | 3 days before the due day, and on it |
| Recurring bills | Set on each recurring entry |
| Backup | Every 1 to 30 days |

The daily log reminder can stay quiet on days you have already added something. Turn off *Skip if I've already logged*
to get it every time.

Every notification plays `assets/cash_register.wav`. To use another sound, change the file in `app.json`, and `SOUND` and
the channel ids in `src/notify.ts`, then build again. Use only small letters, numbers and `_` in the file name.

**Reply to add an entry.** Type into the reminder without opening the app:

| You type | It adds |
|---|---|
| `250 lunch` | ₹250 expense, in the category you last used for "lunch" |
| `1.2k uber to office` | ₹1,200 expense, Transport › Taxi / Auto |
| `+5000 freelance` | ₹5,000 income |

**If reminders come late or not at all,** check three phone settings: *Notifications* allowed, *Alarms & reminders*
allowed, and *Battery* set to Unrestricted. The app's Settings screen shows all three with a button for each. If two or
more are off while a reminder is on, a popup on Home offers to fix them.

<br clear="right">

## Backups

There are two, and each has its own number of days:

- **Backup reminder** asks you to save a copy somewhere else, such as Drive. This is the one that helps if you lose the
  phone.
- **Auto-backup** (Android) writes a file into a folder you choose and keeps the newest five. It runs when you open the app
  and a backup is due.

Restore from *More → Import / Export → Restore from backup*. Uninstalling the app deletes its data, so save a backup
first.

## First use

1. Follow the setup screen, or go to *More → Import / Export → Import Excel file* and pick a tracker workbook with the
   Transactions, Categories, Accounts, Investments and Budget sheets.
2. In *More → Settings*, check the tracking start date.
3. In *More → Accounts*, check each opening balance **as of that date**. For a credit card, add its statement day, due
   day and limit.
4. In *More → Settings*, turn on the reminders you want.

## Run and build

You need [Node.js](https://nodejs.org). Building on your own computer also needs Android Studio.

```bash
npm install
npx expo run:android      # builds the app and installs it on a connected phone or emulator
```

After that first build, `npx expo start` is enough for changes to the code in `src`. Build again after adding or
removing a package, or changing `app.json`:

```bash
npx expo prebuild --platform android --clean
npx expo run:android
```

To get an APK you can share, use Expo's build service:

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

Expo Go can open the app for a quick look, but notifications and app icon shortcuts need a real build.

## How amounts are counted

- **Amount** is the full amount paid. **Share** is what others owe you. Reports use Amount minus Share.
- **Transfers** are never income or expense. Leave one side blank when that account is not yours.
- **Lent to someone** counts as money owed to you until it is paid back.
- Entries with **no account** count in the default account.
- **Investments** are linked by name: use the investment's name as the description of its entries.
- **Expected income** is not part of safe to spend until it arrives.

To compare the app's totals with an Excel tracker, run the app's own importer on it. It prints the yearly totals,
balances and net worth:

```bash
npx tsx scripts/check.ts path/to/Tracker.xlsx
```

## Code layout

Built with Expo SDK 58, React Native, TypeScript and SQLite.

| Path | What is in it |
|---|---|
| `App.tsx` | Tabs, navigation, app lock and popups |
| `src/screens/` | One file for each screen |
| `src/components/`, `src/ui.tsx` | Shared controls, cards and charts |
| `src/store.tsx` | App state and everything that changes data |
| `src/db.ts` | Database tables and queries |
| `src/calc.ts` | Balances, monthly totals, budgets and net worth |
| `src/cards.ts`, `src/loans.ts`, `src/savings.ts`, `src/safespend.ts` | Card bills, EMIs, savings and safe to spend |
| `src/reminders.ts`, `src/remindhealth.ts` | Which reminders to schedule, and the phone settings check |
| `src/quickadd.ts` | Turns `250 lunch` into an entry |
| `src/backup.ts`, `src/autobackup.ts`, `src/xlsx.ts` | Backups and Excel |

Check types with `npx tsc --noEmit`.
