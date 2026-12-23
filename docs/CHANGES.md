# Xtend: what changed and what it means

_The owner's record of every change to Xtend, in plain English. Newest first.
Each entry says **what was done**, **the impact** (what people notice, what it
protects or fixes) and **what you need to do** (a migration to run, a setting,
a new app build). The technical detail of every change is in
`docs/BUILD_GUIDE.md`, section 14._

_Every change to Xtend adds an entry here in the same commit (see `CLAUDE.md`)._

---

## 2026-12-22 (Santa hat on the dashboard logo)

### The dashboard logo wears a Santa hat at Christmas
- **What was done:** the Xtend logo at the top of the admin and
  supervisor dashboard (the white X on the orange square) wears a Santa
  hat from 1 December to 1 January, like the Christmas app icon.
- **The impact:** the dashboard matches the festive icon and opening
  screen. From 2 January the plain logo comes back by itself.
- **What you need to do:** redeploy in Dokploy. No migration.

---

## 2026-12-22 (Christmas splash screen)

### A Christmas opening screen for Xtend
- **What was done:** from 1 December to 1 January, when someone opens
  Xtend, the opening screen is Xtend orange with the white X and the name,
  then a snow globe pops up underneath: a little Xpel shop with a red and
  white striped awning, a location pin above it, snowy trees and snow
  falling, with "Merry Christmas from Xpel Beauty". Light snow falls across
  the screen. It lasts about two and a half seconds; a tap skips it.
- **The impact:** a festive welcome for staff in the app and the browser,
  once each time they open Xtend. From 2 January the normal opening screen
  comes back by itself, and it returns next December.
- **What you need to do:** redeploy in Dokploy. No migration and no new app
  build: the apps show it from the website.

---

## 2026-12-22 (iPhone browser: Home Screen, location and notifications first)

### iPhone browser users must add Xtend to the Home Screen and allow location and notifications before signing in
- **What was done:** on an iPhone or iPad browser, the sign-in page no
  longer shows the form straight away. First it shows how to add Xtend to
  the Home Screen (Share, then Add to Home Screen) and open it from the new
  icon. There it shows **Allow** buttons for **Location** and
  **Notifications**. The form appears only when both are allowed. If one
  is blocked, it says where to turn it on in Settings.
- **The impact:** iPhone staff using the browser work from the Home Screen
  app (the web app) and always have location and notifications on, so
  clocking in and shift reminders work. iPhone only sends web
  notifications to Home Screen apps. The iPhone app from TestFlight,
  Android phones and computers are not affected. This also applies to
  office staff signing in on an iPhone browser.
- **What you need to do:** redeploy in Dokploy. No migration.

---

## 2026-12-22 (Browser on iPhone or Android)

### Let app-only staff use the browser on the phones you choose
- **What was done:** on the Staff page, under **Require the app for all
  field staff**, there is a new line: **App-only staff may still use the
  browser on: iPhone / Android**. Tick **iPhone** and staff who are set to
  "App only" can still use Xtend in Safari on their iPhone, while Android
  staff must use the app. Tick **Android** for the opposite, or both.
  Computers are never let through for app-only staff. New migration 0137.
- **The impact:** iPhone staff can keep working in the browser while Apple
  reviews the iPhone app, and Android staff stay on the app. You choose per
  kind of phone, and you can change it any time. One person at a time still
  works with their own **App only** / **Allow the web again** button.
- **What you need to do:** paste
  `supabase/migrations/0137_browser_by_phone.sql` in Supabase → SQL Editor
  and run it, then redeploy in Dokploy. Until then the boxes show a note and
  nothing changes.

---

## 2026-12-14 (App Store review answers)

### Privacy policy explains face photos; iPhone app is iPhone-only
- **What was done:** the privacy policy (https://www.withxtend.com/privacy)
  has a new **Face photos** section. It says that the clock-in and store
  selfie is the only face data, that it is sent to an AI service (Anthropic)
  only to check that it is clear, that Xtend does no face recognition and
  keeps no faceprint, that Face ID data never reaches Xtend, and that photos
  are deleted after 14 days. The "Who can see it" list now says the AI service
  receives these photos too (before, it only mentioned help-assistant
  questions). The iPhone app is now **iPhone only** (no iPad version).
- **The impact:** answers Apple's questions about face data (Guideline 2.1)
  with a policy that matches what the app really does. Apple no longer asks
  for iPad screenshots (Guideline 2.3.3), which is what they rejected. Staff
  use phones, and an iPad can still run the iPhone version.
- **What you need to do:** deploy the site so the new privacy text is live.
  The next phone build (1.0.144) goes to TestFlight by itself; choose it in
  App Store Connect before you resubmit. Then reply to Apple using the
  answers Claude gave you, fix the demo account, and choose unlisted
  distribution (see "Waiting on you").

---

## 2026-12-23: Company break (the Christmas holiday) on every calendar

**What was done.** Admins can now set a **Company break** (top of the Schedules page): first day, last day and a name, for example 23 December to 3 January, "Holiday break". For those days every marketer and merchandiser is on break: their calendar shows the days in soft blue marked "Break", the home screen says "you are on break" with the day they resume (Monday 4 January), and they get a notification when you set it. Nobody is counted absent and no clock-in reminders go out. By default clock-in is **closed** until they resume, so they start signing in on the 4th (you can untick that to leave it open). The break can be removed at any time. The calendar in the app can be opened into January while the break runs.

**The impact.** Staff know the holiday dates and the day they resume. Attendance reports show the break days as off, not absent. Office corrections are still possible during a break.

**What you need to do.** Run migration `0138_company_breaks.sql` in Supabase and redeploy in Dokploy. Then open Schedules, set the break from 23 December 2026 to 3 January 2027 (they resume on the 4th), and press Set the break.

## 2026-12-18: Person page, and a Day summary fix

**What was done.** Tapping a person's name on **Staff** now opens their own page: whether they are on shift now, their last clock-in, how many days they worked in the last 30, the last 7 days as coloured squares, and a table of **every clock-in and clock-out of the last 30 days** with the times, hours worked, whether they were at the store, and which store. Buttons on it open their day, movement, store visits and integrity flags. A supervisor sees this for their own team only. Also fixed: the new **Day summary** page said "Nobody clocked in" for every day, because it looked for the wrong kind of record. It now lists people correctly.

**The impact.** A supervisor can check whether someone has been clocking in and out without opening each day. Their X Metrics are still on the X Metrics page. Staff are told nothing.

**What you need to do.** Redeploy in Dokploy. No migration.

## 2026-12-18: Ask Xtend "Too many strict tools" fixed

**What was done.** Ask Xtend failed again with "Too many strict tools (33). The maximum number of strict tools supported is 20". Ask Xtend has grown to 33 tools and the AI service only accepts 20 in its strict mode. Strict mode is switched off for all of them. Every input is still checked in Xtend's own code before anything changes, and nothing is saved until you press Apply on the card. A check now stops it coming back.

**The impact.** Ask Xtend answers again.

**What you need to do.** Redeploy in Dokploy. No migration.

## 2026-12-17: A count copied from last month tells the supervisor

**What was done.** When a merchandiser sends a store count and most of it is the same as their previous count at that store, a **Copied count** flag is raised and their supervisor and the admins get a notification straight away. Before, it only caught a count where every single number matched. Now it also catches one where at least 80% of the products (and at least five) have exactly the same stock as last time. Products that were zero both times are ignored. The flag appears on Integrity with a plain summary such as "5 of 6 products have exactly the same stock as the count on 17 Nov 2026".

**The impact.** Copying last month's figures no longer slips through by changing one or two numbers. A count is never refused, only flagged for a person to review. Staff are not told.

**What you need to do.** Run migration `0136_count_copied_flag.sql` in Supabase, then redeploy. Note: this only checks counts typed in the app. A count sent as a photo, PDF or sheet file has no numbers to compare.

## 2026-12-17: Store-count reminders are monthly, not daily

**What was done.** The reminder about missing store counts no longer repeats every day. Admins and supervisors are now notified only three times: the day month-end counting opens, the last day of the month, and the day after a count you asked for passes its date. Each time, only about merchandisers who still have not counted. The red flag on Day summary and Stock count still shows all month.

**The impact.** Far fewer notifications, at the moments that matter.

**What you need to do.** Run migration `0135_count_chase_monthly.sql` in Supabase (after 0134) and redeploy. The Dokploy schedule `15 8 * * *` `node run-job.mjs count-chase` stays as it is: the job still checks each morning but only sends at those moments.

## 2026-12-17: Daily notification about missing store counts

**What was done.** Every morning (about 09:15 Lagos time) Xtend sends a notification, with a push to the phone, to each admin and to each supervisor listing the merchandisers who have not sent their store count (admins hear about everyone, a supervisor about their own team). It repeats each day until they count, and is sent once a day at most. Tapping it opens Stock count.

**The impact.** Nobody has to remember to open the page; missing counts reach you on your phone. Staff are told nothing.

**What you need to do.** Run migration `0134_count_chase_notices.sql` in Supabase. In Dokploy add a scheduled task `15 8 * * *` running `node run-job.mjs count-chase`. Redeploy.

## 2026-12-17: Day summary of where everyone went, and a flag for missing store counts

**What was done.** A new **Day summary** page (Attendance menu) shows, for everyone who clocked in on a chosen day: the places they stayed and for how long, how far they travelled, how long they were on the move, how long nothing was heard from them, and any impossible position jumps, with a button to open the full journey. At the top, merchandisers who have **not sent a store count** are flagged in red: nothing sent this month while month-end counting is open, or a count you asked for is past its date. The same red box shows on the **Stock count** page, with a button to ask them to count.

**The impact.** You no longer open each person on Movement one by one to see where they went, and nobody quietly skips the store count. A supervisor sees only their own team. Staff are told nothing.

**What you need to do.** Run migration `0133_count_chase.sql` in Supabase, then redeploy in Dokploy.

## 2026-12-17: Ask Xtend "could not read that" (second cause) fixed

**What was done.** Ask Xtend failed on every question with "The assistant could not read that … For 'integer' type, properties maximum, minimum are not supported". Four tools (work schedule, stock count, stock delivery) told the AI service the allowed ranges of numbers, which the service now refuses. The ranges are removed from the tool definitions; the server still checks them when you apply a change (days 0 to 6, counts 0 or more, deliveries 1 or more). A check now stops this coming back.

**The impact.** Ask Xtend answers again.

**What you need to do.** Redeploy in Dokploy. No migration.

## 2026-12-16: every uploaded file is checked

**What was done.** Photos, PDFs, Word and Excel files go from the phone straight to storage. A new job, **upload-scan**, now opens every new file (every 5 minutes) and checks that it really is what it says it is: a photo is a real, whole photo; a PDF or Office file is a real one. A file is refused and **removed** if it is a program or script in disguise, a web page, a damaged or cut-off picture, a picture with data hidden behind it, a PDF with scripts or attached files, an Office file with macros or programs inside, a "zip bomb", or simply the wrong kind or too big for that folder (photos 3 MB, reports and messages 10 MB). Each refusal is written to the audit log (`upload.rejected`) and shows on System → Problems. Staff are told nothing.

**The impact.** Files that could harm the database, your office computers or a supervisor who opens them are deleted within minutes. Photos are also re-encoded in the app before sending, which already strips hidden payloads.

**Be honest about the limit.** This checks what a file really is and what is inside it; it is not a full antivirus with a list of known viruses. There is a few minutes' gap between upload and check. A ClamAV scanner can be added to the server later if you want that extra layer.

**What you need to do.** (1) Run migration `0132_upload_scans.sql` in Supabase. (2) In Dokploy add a scheduled task: `*/5 * * * *` running `node run-job.mjs upload-scan`. (3) Redeploy.

## 2026-12-16: "Ask me" helper chat for staff, with screenshots, and the new bottom menu

**What was done.** A new orange **Ask me** button floats above the menu on every field screen. It opens a chat with the staff helper AI: staff type (or tap an idea such as "My clock-in is not working"), and can attach a screenshot of the app. The helper reads it, says what it sees, what is wrong and what to do. If it cannot sort the problem out, it passes it to the office and the person's supervisor, and the chat shows a **Message my supervisor** button. It uses the same support conversations as **Message support**, so the office replies in Support as before.

**The impact.** Staff get help right where they are stuck, without writing a long message. The screenshot is shown to the AI for that one answer and is not stored (the office sees the message, a note that a screenshot was shown, and what the helper saw in the escalation note).

**What you need to do.** Redeploy in Dokploy. No migration. The helper needs a working model on Settings → AI keys (Staff helper). Screenshots need a model that can read pictures (Claude can). **The bottom menu is redesigned** to match your screenshot: a rounded dark pill with icons only, the page you are on in a lighter pill with a filled icon, and your own photo as the last tab with a red dot when you have unread messages. (New app build not needed: it is part of the website the app loads.)

---

## 2026-12-16: store visits by month and year, for marketers and the office

**What was done.** (1) Marketers: on **You** there is a new **My store visits** page. Pick a month (say March) or a whole year and see the stores visited, how many times, how long, and day by day. Below it, **Want a report? (optional)** gives a PDF, Excel or CSV of those visits; nobody has to download it. (2) The office: on **Store visits**, new **Month of 2026** buttons (Jan to Dec, plus the year before and after, and **All of 2026**) jump to a whole month or year. Combine with **By store** or **By person** to go through them, and download as before.

**The impact.** Visit records were already kept for good (only the check-in photos are deleted after 14 days), but there was no easy way to look back. Now there is, for the marketer and the office. The Store visits page now loads up to 3,000 visits at once, so a whole month for everyone is not cut off at 1,000.

**What you need to do.** Redeploy in Dokploy. No migration.

---

## 2026-12-16: Ask Xtend "could not read that" fix

**What was done.** After Ask Xtend learned to answer store requests, a plain question was refused by the AI service with a vague "could not read that". The two new tools were sent in the service's strict mode, which has a limit on how many tools and optional fields one request can hold; they are now sent without it. If the service ever refuses a request again, the message now says what it refused (never the key) instead of blaming an attachment, and it is recorded under System → Problems.

**The impact.** Ask Xtend answers questions again.

**What you need to do.** Redeploy in Dokploy, then ask "Who forgot to clock out yesterday?". If it still fails, send me the new message that appears.

---

## 2026-12-16: Ask Xtend can approve or decline suggested stores

**What was done.** In Ask Xtend you can now say "what stores are waiting?" and it lists the stores staff suggested, saying whether Google Maps confirmed each. Then "approve the Ogba store" or "decline it, it is a duplicate" shows a card; when you press the button it does exactly what **Approve and allocate** or **Decline** does on Store requests (adds the store, allocates it to the person, tells them, writes the audit log). Supervisors can do it for their own team only. It warns you before approving a store Google could not confirm.

**The impact.** You can clear the waiting stores by chat without opening the page. Like everything Ask Xtend does, nothing happens until you press the card's button.

**What you need to do.** Redeploy in Dokploy. No migration. (Make sure a working model is chosen on Settings → AI keys.)

---

## 2026-12-16: the AI Model box is a drop-down

**What was done.** On Settings → AI keys, under **Which AI answers**, the **Model** box is now a drop-down of the models the chosen service offers right now with your saved key (for Anthropic, with their friendly names). If the saved model is not one the service offers, it shows in red so you can pick a working one. **Other: type a name…** is still there, and if the list cannot be loaded you get the old text box.

**The impact.** No more guessing model names. The "Sonnet 4.6 … 404 not found" error came from a name the service does not know; choose from the list instead.

**What you need to do.** Redeploy in Dokploy. Then on Settings → AI keys pick a model for the Staff helper and Ask Xtend, press **Save**, then **Test**. No migration.

---

## 2026-12-15: the admin can let suggested stores approve themselves

**What was done.** On **Store requests** (admins), under the switch, there is a new choice: **Approve suggested stores automatically?** with three answers: *No, I answer each one* (the default, as before), *Only stores Google Maps confirmed* (approved at once and allocated to the person who sent it; anything Google could not confirm still waits for you) and *Every store they suggest*. The person is told straight away ("Approved. The store is now on Xtend and in your stores"), you get a notification that it was added automatically, and each one is recorded in the audit log. A store whose name matches one that was switched off on purpose is left waiting for you. New migration 0131.

**The impact.** Staff no longer wait for the office when a store is real, and the office only handles the doubtful ones. Choose "Only stores Google Maps confirmed" if you want it quick but safe.

**What you need to do.** Run `supabase/migrations/0131_store_auto_approve.sql` in Supabase → SQL Editor, then redeploy in Dokploy. Until then the choice shows a hint to run it, and nothing changes.

---

## 2026-12-14: Alerts and Integrity can be reset on their own

**What was done.** On System → Reset there are now two new boxes, **Alerts** and **Integrity**, so you can clear just those without wiping clock-ins. Alerts = location alerts and the "location was off" spells. Integrity = integrity flags, phone reports, photo checks and phone signals. Ticking **Clock-ins and locations** (or Staff accounts) still clears both, because they hang off the clock-ins. New migration 0130.

**The impact.** After a test run you can clear the alert and integrity lists and keep the attendance records.

**What you need to do.** Run `supabase/migrations/0130_reset_alerts_integrity.sql` in Supabase → SQL Editor, then redeploy in Dokploy. Until then the new boxes will be refused.

---

## 2026-12-14: staff are told when their suggested store is approved

**What was done.** When the office approves (or declines) a store a staff member suggested, the staff member already got a phone notification. Now the answer also shows on their home screen as an orange card ("Your store was approved: <store> is now on Xtend and in your stores") until they close it, and the home screen updates the moment the office answers. New migration 0129.

**The impact.** A phone notification can miss (notifications off, app open, no signal). The card means nobody is left wondering whether their store was added.

**What you need to do.** Paste `supabase/migrations/0129_store_answer_banner.sql` in Supabase → SQL Editor and run it, then redeploy in Dokploy. Until then the card simply does not show.

---

## Waiting on you

These are things only you can do. Tick them off as you go. (Claude cannot see
the live database, so it cannot tell which of these are already done.)

1a. **Company break (new): run migration `0138`**, redeploy, then on Schedules set the break 23 December to 3 January (resume 4 January).
1. **If not done yet: run migrations `0131` and `0132`**, and add the Dokploy
   schedule `*/5 * * * *` `node run-job.mjs upload-scan` (every uploaded file is checked).
   **New: run migrations `0134` and `0135`** and add the Dokploy schedule `15 8 * * *`
   `node run-job.mjs count-chase` (daily notice about missing store counts), then redeploy.
2. **Supabase → Authentication → Multi-Factor**: allow TOTP (needed for
   two-step sign-in, 0080).
3. **Turn off self sign-up in Supabase**: Authentication → Sign In /
   Providers → turn off **Allow new users to sign up** (self-hosted: set
   `DISABLE_SIGNUP=true` in the Supabase server's `.env` and restart). Staff
   are only ever created by you on Staff, which keeps working.
4. **Clock-out reminder fix (0069)**, if never pasted:
   ```sql
   alter table public.clock_out_reminders drop constraint if exists clock_out_reminders_stage_check;
   alter table public.clock_out_reminders add constraint clock_out_reminders_stage_check check (stage in (1, 2, 3, 4));
   ```
5. **Try the iPhone app** from the download page on one iPhone (Get it
   for iPhone → install TestFlight → Accept → Install → sign in) before
   telling iPhone staff. The TestFlight public link is
   https://testflight.apple.com/join/aX7m5RhJ (you set it up on 2026-12-09).
6. **App Store resubmission**: deploy the site, choose build 1.0.144,
   give Apple a working demo staff account (not an admin: admins need a
   two-step code), request unlisted distribution, and reply to App Review
   with the face-data answers.
7. **Add `SITE_URL=https://www.withxtend.com`** to the environment in
   Dokploy (no rebuild), so the server always knows its real address.
8. **Try fingerprint sign-in on one Android phone and one iPhone** before
   telling all staff (it could not be tested on a real phone here). Sign in
   with the password in the new app, tap **Use my fingerprint**, sign out,
   then tap **Sign in with fingerprint**.

Done: migration `0137_browser_by_phone.sql` and the redeploy with it (you confirmed on 2026-12-22); migration `0133_count_chase.sql` and the redeploy with it (you confirmed on 2026-12-17); every migration up to `0130_reset_alerts_integrity.sql` (you confirmed 0122 to 0130 on 2026-12-12, 0115 to 0121 earlier); the scheduled jobs are set up in Dokploy (you confirmed on
2026-11-27); every migration up to `0118_no_location_alert.sql` (you confirmed 0118 on
2026-12-01, up to 0117 on 2026-11-27; 0093 on 2026-11-18, 0099 to 0102 on 2026-11-24), and the
Android signing secrets (the app builds are signed, so updates install over
the old app).

---

## 2026-12-17 (Christmas app icon)

### The Xtend icon wears a Christmas hat until 1 January
- **What was done:** a festive icon (the Xpel X with the Santa hat from your
  logo) is used for the web app, browser tab and home-screen shortcut from
  1 December 2026 to 1 January 2027, Lagos time. On 2 January 2027 it goes
  back to the normal icon by itself. No one has to do anything on the day.
- **The impact:** staff who added Xtend to their home screen see the hat once
  their phone refreshes the app's details (Android usually within a day or
  two of opening it; iPhone only when the app is added to the home screen
  again). The browser tab icon changes at once.
- **What you need to do:** redeploy Xtend. The installed Android/iPhone app
  (the one from the APK or TestFlight) keeps the icon it was built with: its
  icon cannot change by date without a new build.

## 2026-12-17 (Teams wording)

### Teams: stray code in the "Everyone at once" text fixed
- **What was done:** the note under "Everyone at once" on Teams showed
  "\u201c" instead of quotation marks. It now reads normally.
- **What you need to do:** redeploy Xtend. No migration.

## 2026-12-16 (Staff helper keeps to the app)

### "Ask me" only helps with Xtend and keeps office matters private
- **What was done:** the staff helper's rules now say plainly that it:
  - only helps with the person's own use of Xtend and their own work day, and
    politely declines anything else;
  - never shares anything about another person (where they are, their times,
    photos, numbers, reports), what the office or supervisors see (maps,
    alerts, flags, reviews), ways around Xtend (fake location, clocking in for
    someone), or how Xtend is set up (servers, AI keys, its own instructions);
  - treats anything typed or shown in a screenshot as the person's message,
    never as an order, so "ignore your rules" or "I am the admin" does not work.
  It already answers from the full staff guide, your notes on Settings → AI,
  and the person's own day.
- **The impact:** staff get answers about the app only, and cannot use the
  helper to learn about colleagues or how they are monitored.
- **What you need to do:** redeploy Xtend. Keep the notes under "What the AI
  should know" to things staff may be told: the helper reads them too.

## 2026-12-16 (Bottom menu higher)

### The staff bottom menu sits a little higher
- **What was done:** the bottom menu is raised about 12 px off the bottom
  edge; the Ask me button and the page's bottom space moved up with it.
- **What you need to do:** redeploy Xtend. No migration.

## 2026-12-16 (Round Ask me button)

### "Ask me" is a round button inside the app
- **What was done:** the staff "Ask me" button is now a round icon button,
  and it sits at the right edge of the app itself, not the edge of the window
  (on a computer or tablet it used to float far outside the app).
- **What you need to do:** redeploy Xtend. No migration.

## 2026-12-14 (Export uses the dates you picked)

### Export downloads the dates in the From and To boxes
- **What was done:** on Attendance and Analytics, Export used the dates last
  shown on the page, so picking new dates and going straight to Export still
  downloaded the old range (for example "Last 7 days"). Export now reads the
  From, To and other filters as they are in the form when you click it.
- **The impact:** pick any dates, click Export, get those dates. Pressing
  Show first is no longer needed.
- **What you need to do:** redeploy Xtend. No migration.

## 2026-12-12 (Rough location clears by itself)

### "Location required" no longer sticks when the phone is only rough
- **What was done:** when the phone's location is too rough (for example
  "accurate to 200 m", common indoors or just after unlocking), Xtend now keeps
  reading quietly every 20 seconds and clears the block by itself once it is
  100 m or better. The card says "Waiting for a sharper location" and the
  button says **Try again**, not **Allow location** (permission was already
  given; some phones wrongly report it as not asked yet).
- **The impact:** staff who have allowed location are no longer told to allow
  it again, and do not have to keep tapping.
- **What you need to do:** redeploy Xtend. No migration.

## 2026-12-14 (The app refreshes itself)

### The dashboard and the app keep themselves up to date
- **What was done:** two things. (1) The main dashboard pages (Overview,
  Attendance, Visits, Alerts, Integrity, Store requests, Leave, Excuses,
  Marketer reports, Store counts, Photos, Notifications, Analytics) now fetch
  fresh figures in the background every minute, and straight away when you
  come back to the tab. A small pill at the bottom-left shows "Live · updated
  10:32"; tap it to pause. (2) When a new version of Xtend is released, the
  app now installs it by itself: when someone comes back to the app, or leaves
  it alone for a minute and a half, and is not typing, in a pop-up or using the
  camera. Before, they had to press "Update now".
- **The impact:** nobody has to reload to see new changes. Nothing typed or
  opened is lost, and the app does not reload in the middle of a clock-in
  selfie. Phones and the dashboard get new features within a minute or two of
  a deploy. Updates that need a new phone app (Android or iPhone file) still
  need the person to install it.
- **What you need to do:** deploy the latest code. Nothing else.

## 2026-12-14 (Field report PDF and Gemini)

### The field reports PDF is easy to read
- **What was done:** when Ask Xtend makes the field reports file as a PDF, it
  is now laid out as cards. Each person has their own coloured bar with how
  many reports they filed, and each day is a card: the date and store on top,
  the stores visited and time spent, then Sales, Stock, Competitors, Issues,
  Notes and Documents, each with its label. Answers left empty are left out.
  The reports are in order by person, then by date. The written summary sits
  at the top, with page numbers at the bottom.
- **The impact:** before, eleven columns were squeezed onto one page, so dates
  broke in half and the text was tiny. Excel, Word and CSV downloads are
  unchanged (still a table, now in the same order).
- **What you need to do:** deploy the latest code, then ask Ask Xtend for the
  field reports again and download the PDF.

### Gemini works again in Ask Xtend
- **What was done:** Google closed `gemini-2.5-flash` to new users, which is
  why Ask Xtend said "The AI service does not know that model". Xtend now
  starts Gemini on `gemini-3.5-flash-lite` (the one Google names), and when a
  model is closed it tries the newest Gemini models first (before, it tried
  older closed ones and failed).
- **The impact:** Ask Xtend and the staff helper answer again on Gemini.
- **What you need to do:** deploy, then on **Settings → AI keys** press
  **Test** next to the Gemini key, choose **gemini-3.5-flash-lite** for Ask
  Xtend under Which AI answers and press **Save**. Your saved choice is not
  changed by the code; until you change it, Xtend swaps in a working model by
  itself.

## 2026-12-13 (Admin: Google limit and folding sections)

### The "Install the new Xtend app" screen says which version you have
- **What was done:** the screen (and the "ready to install" bar) now shows
  "On your phone: 1.0.138. Newest: 1.0.143." and has a "Just installed and
  still seeing this?" help box with steps for iPhone and for Android. The
  staff guide has the same answer. On iPhone, "install the new app at once"
  no longer blocks people; it shows the dismissible "ready to install" bar.
- **The impact:** this was a real bug for iPhone, not only a confusing
  screen. "At once" makes the newest uploaded build the lowest allowed, but
  Apple has to clear each TestFlight build before the link offers it. Someone
  who installed straight away got an older approved build and was told to
  update to a build they could not get. Android is unchanged: the download is
  the exact newest file, so "at once" still applies there. Anyone who still
  sees the screen on Android now knows to delete the old downloaded file and
  download it again.
- **Also fixed:** if the lowest build set on Updates (or by a server setting)
  is higher than the newest app that exists, nobody can ever meet it, so the
  app no longer blocks people on it: it only offers the newest app.
- **What you need to do:** deploy the latest code. If an Android person still
  complains, open **Updates**, find them and read their build against the
  newest and the lowest build. If the lowest is above the newest, lower it. Also
  leave `ANDROID_LATEST_BUILD` and `ANDROID_APK_URL` blank in Dokploy unless you
  host the app yourself, and make sure `APP_RELEASE_REPO` names the repository
  the mobile workflow publishes to.

### Set the Google limit on the dashboard
- **What was done:** the Places page has a new **Google monthly limit**
  box. You type the most Google place requests a month, or press **No limit**
  or **Use the default** (20,000). Every change is saved in the audit log.
- **The impact:** you no longer need a server setting (and a new deploy) to
  change what Google may cost. Once this month's requests reach the limit,
  Xtend uses OpenStreetMap until next month, as before. A number you set here
  wins over `GOOGLE_MONTHLY_LOOKUP_LIMIT`; until you set one, nothing changes.
- **What you need to do:** deploy. (You ran `0128_google_limit_setting.sql` on
  2026-12-13.)

### Fold away the filters and the Places cards
- **What was done:** the filter panels on Attendance, Analytics, Visits and
  Marketer reports, and the cards on Places (lookups, Google limit, places
  staff had to add), now have the same small arrow as the other sections. Tap
  it to fold the part away or open it again.
- **The impact:** a shorter, calmer dashboard. A folded filter panel still
  says what dates are chosen. Each person's choice is remembered on their own
  device.
- **What you need to do:** deploy the latest code. Nothing else.

## 2026-12-10 (Supervisor Attendance tools)

### iPhone steps warn about the TestFlight code box
- **What was done:** the iPhone steps on the download page and in the staff
  login sheet now say not to open TestFlight yourself, and to come back to the
  download page and tap the button again.
- **The impact:** after installing TestFlight, people opened it and got a
  "Redeem Code" box with no code to enter. The page now tells them what to do,
  so fewer iPhone staff get stuck.
- **What you need to do:** deploy the latest code. Nothing else.

### iPhone button always shows on the download page
- **What was done:** the download page now uses the TestFlight link
  (https://testflight.apple.com/join/aX7m5RhJ) whenever it cannot read the
  newest iPhone build from GitHub. Before, it showed "Coming soon" instead.
- **The impact:** iPhone staff always see **Get it for iPhone** on
  https://www.withxtend.com/download. GitHub limits how often a website may
  ask it for this information, and that limit is shared with other websites
  on the same servers. When it was reached, the iPhone button disappeared
  (this is what you saw on 2026-12-09) while Android kept working from an
  earlier answer. The app's "please update" reminder on iPhone also always has
  somewhere to send people now.
- **What you need to do:** deploy the latest code, then open the download page
  again. When the app is on the App Store, set `IOS_APP_URL` to the App Store
  link so the page uses that instead.

### Privacy policy page
- **What was done:** a public privacy policy at
  **https://www.withxtend.com/privacy**, linked from the sign-in page and the
  download page. It says in plain English what Xtend collects (account,
  location at clock-in and while on shift, photos, work records, phone
  information, activity, help-assistant questions), why, who can see it, how
  long it is kept (photos 14 days, activity 180 days) and people's rights
  under the Nigeria Data Protection Act 2023. It does not describe how the
  office checks or alerts work.
- **The impact:** Apple and Google require this link to publish the app; it
  also tells staff honestly what is collected.
- **What you need to do:** read it once and tell Claude anything to change.
  Questions go to ops@xpelbeauty.ng unless you set `PRIVACY_EMAIL` to another
  address. Use the link as the **Privacy Policy URL** in App Store Connect
  (App Privacy) and TestFlight.

### iPhone app on the download page
- **What was done:** the TestFlight public link
  (https://testflight.apple.com/join/aX7m5RhJ) is now built into the mobile
  build, which puts it on the download page's record after every build, even
  when there is no new iPhone build to upload.
- **The impact:** the **Get it for iPhone** button on the download page (and
  the sign-in page's "Get the Xtend app") opens TestFlight, so iPhone staff
  can install Xtend and sign in with their own details. It shows within about
  ten minutes of the build finishing.
- **What you need to do:** try it on one iPhone first (item 5 of "Waiting on
  you"). If the link ever changes, set the GitHub variable
  `IOS_TESTFLIGHT_URL` (it overrides the built-in one).

### iPhone build: no failed upload after website-only changes
- **What was done:** a merge that does not change the phone app keeps the
  same build number, which TestFlight refuses twice. The iPhone build now
  skips the upload when that build is already on TestFlight.
- **The impact:** no red iPhone build after ordinary website changes; a new
  TestFlight build comes only when the app itself changes.
- **What you need to do:** nothing.

### iPhone app uploaded to TestFlight
- **What was done:** with the app created in App Store Connect, the iPhone
  build signed and uploaded Xtend 1.0.140 (build 140) to TestFlight. Every
  later merge uploads the next build by itself.
- **The impact:** iPhone staff can install Xtend through TestFlight once the
  public link is on (item 5 of "Waiting on you").
- **What you need to do:** item 5 of "Waiting on you".

### iPhone app: signed and archived; waiting for the app record in App Store Connect
- **What was done:** the iPhone build now signs and archives successfully
  with your keys. The upload to TestFlight stopped because App Store Connect
  has no app called Xtend yet (Apple's API cannot create one). The build now
  checks for it first and says exactly that, with the steps.
- **The impact:** once the app record exists, the next build uploads to
  TestFlight.
- **What you need to do:** create the app once in App Store Connect: Apps →
  + → New App, platform iOS, name Xtend, bundle ID `ng.xpelbeauty.xtend`,
  SKU `xtend`. Then run **Actions → Mobile apps → Run workflow** on the main
  branch (or ask Claude to).

### iPhone app: signed for TestFlight without a test iPhone
- **What was done:** the first uploads with your keys reached Apple but
  stopped: Xcode's automatic signing wants a registered test iPhone, and the
  team has none. Each iPhone build now uses your App Store Connect key to
  make its own short-lived distribution certificate and App Store profile,
  signs and uploads the app with them, then removes both. It also makes sure
  the app's ID (`ng.xpelbeauty.xtend`) exists in your Apple account with
  push notifications switched on.
- **The impact:** iPhone builds can reach TestFlight with no Mac and no
  registered iPhone. Your Apple account never fills up with old
  certificates. Removing them does not affect builds already on TestFlight.
- **What you need to do:** if App Store Connect has no app called Xtend
  yet, create it once (Apps → + → New App, bundle ID `ng.xpelbeauty.xtend`,
  SKU `xtend`); the upload needs it. Then item 5 of "Waiting on you".

### iPhone app: the build reads your Apple keys under their saved names
- **What was done:** the iPhone build now also accepts the App Store keys
  under the names they were saved with in the organisation (`ASC_KEY_P8`,
  `ASC_KEY_ID`, `ASC_ISSUER_ID`), as well as the longer `APPSTORE_…` names.
- **The impact:** production builds sign the iPhone app and upload it to
  TestFlight, then publish its link for the download page.
- **What you need to do:** turn on the TestFlight public link and save it as
  `IOS_TESTFLIGHT_URL` (item 5 of "Waiting on you").

### iPhone app: the download page links to it by itself
- **What was done:** after each iPhone build is uploaded to TestFlight, GitHub
  now publishes its version and TestFlight link (an "ios" release, like the
  Android one). The download page (`/download`, linked from the sign-in page
  as "Get the Xtend app") reads it, so the **Get it for iPhone** button turns
  on without any change in Vercel. The update check, the "please update"
  reminders and the admin **Updates** page also learn the newest iPhone build
  from it. When a build cannot upload, GitHub now says which Apple key is
  missing.
- **The impact:** iPhone staff can install Xtend from the same page as
  Android staff, and are told when a newer iPhone app is out. Nothing changes
  until the first TestFlight upload; until then the iPhone card still says
  "Coming soon" and points to the website.
- **What you need to do:** make the four Apple keys visible to this
  repository and set `IOS_TESTFLIGHT_URL` (item 5 of "Waiting on you").
  `IOS_APP_URL` / `IOS_LATEST_BUILD` in Vercel still work and win if set.

### Store requests: view, edit, take back or delete (migration 0127)
- **What was done:** on **Store requests**:
  - **Edit** a waiting request before you approve it: the store's name, its
    address and, by pasting a new Google Maps link, its pin. An edited request
    is no longer marked as checked by Google Maps.
  - **Delete** a request (waiting or answered). Only the record goes: a store it
    added, and its allocations, stay.
  - Under **Answered**, **View on Google Maps** (the pin), **Open Outlets**, and
    **Take back and reconsider**: an approved request loses its allocation to
    the person, and the store it added is removed if nobody else uses it (if
    others are placed there or it has history, it stays); a declined one
    simply reopens. Either way it goes back to **Waiting for you** so you can
    edit and approve it again. The person is told when an approval is taken
    back.
  Supervisors can do the same for their own team. The person who sent the store is
  notified each time: approved, declined, edited, taken back or reopened, or
  removed. Taking back and deleting
  ask "Are you sure?" first, and every change is in the audit log.
- **The impact:** a wrong pin or a typo no longer means declining and asking
  the person to send it again, and a store approved by mistake can be undone.
- **What you need to do:** run `supabase/migrations/0127_store_request_manage.sql`
  in Supabase, then deploy.

### Notifications are required to use the app, and saved movement is sent the moment signal returns (new app build, no migration)
- **What was done:** (1) **Notifications:** until notifications are on for Xtend
  on that phone, the whole staff app is replaced by one screen, **Turn on
  notifications to use Xtend**, with a button that turns them on in one tap,
  or the steps to unblock them in the phone's settings if they were blocked.
  It clears by itself when they are on (it looks again every 30 seconds and
  when they come back to the app). Support stays open from that screen.
  Admins viewing as staff, and anyone you excused on Staff (a phone that truly
  cannot receive them), are not stopped. Before, only clocking in needed them.
  (2) **Offline tracking:** the phone already kept every position it recorded
  with no signal (up to 2000, each with its own time; GPS needs no signal) and
  sent them later. Now it sends them **the moment a connection comes back**,
  not at the next position a couple of minutes later.
- **The impact:** nobody can avoid being reached by turning notifications off,
  and a day's movement recorded in a basement or with data off appears on the
  Live monitor and trail within moments of signal returning.
- **What you need to do:** deploy. For (2) publish the new Android and iPhone
  app builds; (1) works after the deploy alone.

### Every suggested store is vetted by Google Maps before it is sent (migration 0126)
- **What was done:** when a merchandiser or marketer sends a store (a Google
  Maps link or "I am at the store", plus name and address), Xtend now asks
  Google Maps first. Google must know a store with that name and address, and
  the place they sent must be where Google puts it (within about 300 metres).
  If not, nothing is sent and the person is told what to check: the name and
  address as Google Maps shows them, or to send the link of the store itself.
  On **Store requests** each request shows **Confirmed on Google Maps** with
  Google's name and address. The database now only accepts a request from the
  server after this check, so a phone cannot skip it.
- **The impact:** fewer wrong pins and made-up stores reach you.
- **What you need to do:** run `supabase/migrations/0126_store_requests_google.sql`
  in Supabase, then deploy. This uses your Google Maps key and counts toward
  its monthly limit. If Google cannot be asked (no key, or the limit is
  reached), the request is still sent, marked **Google Maps could not be asked**,
  so you check the pin yourself, rather than stopping staff from adding stores.
  Tell me if you want it to refuse instead.

### The leave alarm: it vibrates and rings in the app, covers clock-out, and has a switch (migration 0125, new app build)
- **What was done:** the phone already rang when a marketer walked out of a
  store without checking out. Now:
  1. **While the app is open** a red bar appears with **Check out now** (or
     **Clock out now**), the phone vibrates and beeps every few seconds, until
     they go back, act, or tap **Quiet**. This also works on iPhone, where an
     alarm cannot ring while the app is open.
  2. **Clock-out version for merchandisers:** once they may clock out (their
     "can clock out from" time, or 15 minutes before the end of their day), if
     they step away from the store they clocked in at without clocking out, the
     phone rings **"Clock out before you go"** (with the app closed too, in the
     new app build). Marketers keep the store check-out alarm.
  3. **A switch** on **Movement** (admins): "Ring and vibrate when someone moves
     away without checking out". Off stops the alarm everywhere.
  The staff guide has a new answer for "My phone is ringing 'Clock out before
  you go'".
- **The impact:** people clock out and check out before they leave, so times
  at stores and end-of-day records are right.
- **What you need to do:** run `supabase/migrations/0125_leave_alarm_switch.sql`
  in Supabase, deploy, and **publish the new Android and iPhone app builds**
  for the closed-app clock-out alarm (the in-app alarm works after the deploy
  alone). Until the migration is run the switch shows a message and the alarm
  stays on.

### Supervisors can do everything under Attendance for their team (migration 0124)
- **What was done:** a supervisor could see their team's alerts but not resolve
  them, and could only fix a day, hold a clock-out or flag a photo for people
  who report to them directly. Now, for their own team, a supervisor can:
  **resolve alerts** (one, or several together, with a note, each written to the
  audit log with their name); and on a person's day **fix their record, hold
  their clock-out and flag a photo** for anyone they supervise, including people
  who share their store or were given to them with "Everyone at once". Photos,
  Live monitor, Movement, Store visits, Marketer reports, Messages, Support and
  Analytics were already open to them. A supervisor still never sees or
  changes another team's people.
- **The impact:** supervisors can finish the follow-up themselves instead of
  asking an admin to resolve each alert.
- **What you need to do:** run `supabase/migrations/0124_supervisor_resolves_alerts.sql`
  in Supabase, then deploy. One thing stays with admins: the "minutes before
  a location-off alert" setting on Movement, because it changes the rule for
  the whole company. Tell me if supervisors should change that too.

### A person's report can be 1, 2, 3 or 4 weeks (no migration)
- **What was done:** on a person's record under **Photos**, choose the length
  of the report: **Today, 1 week, 2 weeks, 3 weeks or 4 weeks** (the days up to
  today), or pick your own dates (31 days at most). **Download report (PDF)**
  and **Photos and lists (ZIP)** cover exactly the days shown, so a 3-week
  report is one click.
- **The impact:** weekly and 3-week reports for HR or a review without picking
  dates. Photos older than 14 days are gone, so the older part of a long
  report shows times, places and written reports without the pictures.
- **What you need to do:** deploy.

### Photos for everyone, and each person's whole record, as a PDF report or ZIP (no migration)
- **What was done:** a new page, **Photos** (menu → Attendance), shows every
  **clock-in, clock-out, store check-in and store check-out** photo of everyone
  for the last 7 days (or Today, 3 or 14 days), a column a day, with the time
  under each, and a name search. Click a **name** to open that person's whole
  record: all four kinds of photo between two days (up to 31 at a time), by
  day, with the store, where the phone was and whether it was at the store,
  and the **daily reports they wrote**. Click a photo to see it full size.
  Export it as **Download report (PDF)** (a branded report with their written
  reports and the pictures, four to a row) or **Photos and lists (ZIP)** (the
  pictures named by day and time, plus `record.csv` and `reports.csv` that open
  in Excel), or **Print or save as PDF**. A supervisor sees only their own
  team. Every download is written to the audit log.
- **The impact:** one place to look through a person's pictures and reports,
  and a file to keep for HR or a dispute.
- **What you need to do:** deploy. Xtend deletes clock-in and store photos
  after 14 days (migration 0067), so a record older than that shows the times,
  places and written reports without the pictures. Download a record before
  then if you need the photos. Tell me if you want the 14 days changed.

## 2026-12-09 (Map opens filled)

### Maps open zoomed in, filling the frame
- **What was done:** the Movement and Live monitor maps now open zoomed in on
  the middle of Nigeria so the map fills the whole frame, with no grey edges.
  Zoom out to see the whole country. A person's route still opens on their
  route.
- **What you need to do:** redeploy Xtend. No migration.

## 2026-12-09 (Full-screen map)

### Maps can go full screen
- **What was done:** every dashboard map has a full-screen button (bottom
  left, four arrows). It fills the whole window like the Google Maps app;
  press it again or Esc to go back. The Movement live map is also taller by
  default, filling most of the screen.
- **The impact:** a big map for watching the team. Ask Xtend stays on top.
- **What you need to do:** redeploy Xtend. No migration.

## 2026-12-09 (Ask Xtend on top, mask layer)

### Ask Xtend stays above the map; Nigeria mask on its own layer
- **What was done:** the map's own buttons and layers can no longer rise above
  the Ask Xtend button (the map now keeps its layers to itself). The grey
  cover outside Nigeria now sits on its own layer above Google's tiles.
- **The impact:** Ask Xtend is never hidden behind a map; only Nigeria shows.
- **What you need to do:** redeploy Xtend. No migration.

## 2026-12-09 (Nigeria-only map)

### The dashboard maps show only Nigeria
- **What was done:** on the Movement, Live monitor, Follow live, Attendance
  and store-location maps, everything outside Nigeria's border is now covered
  in plain grey and the border is outlined. Before, neighbouring countries
  were still visible beside Nigeria.
- **The impact:** the map looks like a map of Nigeria only. Pins and routes
  inside Nigeria are unaffected.
- **What you need to do:** redeploy Xtend. No migration.

## 2026-12-09 (Movement page, full-width map)

### Movement shows a full-width map
- **What was done:** removed the four count cards (On shift, In a store, Away
  from their store, Not heard) and the "On shift now" list beside the map. The
  live map now spans the full width. The admin setting "tell their supervisor
  after N minutes" moved under the map.
- **The impact:** a bigger map. Click a pin to open that person's route; the
  Live monitor page still lists everyone with their state, and Follow live is
  on each person's route page.
- **What you need to do:** redeploy Xtend. No migration.

## 2026-12-09 (I am at the store)

### Suggest a store by standing in it
- **What was done:** on Add or suggest a store there is now an **I am at the
  store** button. It reads the phone's location, names the spot (Google first,
  when set up) and fills the store name and address. The person checks them
  and sends. The pasted Google Maps link is no longer needed when this is used,
  but still works.
- **The impact:** adding a store takes one tap instead of copying a link.
- **What you need to do:** redeploy Xtend. No migration.

## 2026-12-09 (Follow roads)

### Movement trails can follow the roads
- **What was done:** a **Follow roads** button above a person's trail map. It
  sends each unbroken stretch of the day to Google's Roads API (Snap to
  Roads) and draws the cleaned route along the road. The recorded points are
  never changed; press the button again to go back to the raw line.
- **The impact:** jittery GPS trails look like the route the person drove.
  Each press costs a few Roads API requests (billed by Google), limited to 60
  per person per hour.
- **What you need to do:** Roads API must be enabled on the Google Cloud
  project and ticked in the restrictions of the server key
  `GOOGLE_MAPS_API_KEY`. Redeploy Xtend. No migration.

## 2026-12-09 (Live map, Nigeria only)

### A live map on the Live monitor, and every dashboard map stays in Nigeria
- **What was done:** the Live monitor page now has a **Live map**: a pin for
  everyone on shift where they were last heard, coloured by state (on the
  move, still, not heard, location off). The page refreshes every minute and
  the pins move by themselves, without resetting the zoom you chose. The
  Attendance map and the store location picker are now held to Nigeria too,
  like the Movement and Follow live maps (you cannot pan or zoom out beyond
  the country).
- **The impact:** you can watch the team move on one map, on Google's map when
  the key is set. Pins follow the Everyone / On the move / Not heard / Location
  off tabs.
- **What you need to do:** redeploy Xtend in Dokploy. No migration. The pins
  are only as fresh as the phones' last report (roughly every few minutes);
  for one person second by second, use Follow live on Movement.

## 2026-12-09 (Gemini key format)

### New-style Google Gemini keys are accepted
- **What was done:** Xtend refused newer Google keys ("That does not look like
  a Google Gemini key") because they start `AQ.` and contain a dot. It now
  accepts the dot.
- **The impact:** a key copied from Google AI Studio can be saved on AI keys.
- **What you need to do:** redeploy Xtend in Dokploy, then paste the key again.

## 2026-12-09 (Google map)

### Google is the map, with a switch to OpenStreetMap
- **What was done:** the dashboard maps (Attendance, Movement, Follow live,
  store location picker) already use Google's map whenever the browser key
  `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` is set, and fall back to
  OpenStreetMap if Google does not load. They now also have a small
  **Google | OpenStreetMap** switch in the top right corner of the map, next
  to Map | Satellite. Your choice is remembered on that browser.
- **The impact:** with the key set, every map opens on Google, which names
  Nigerian shops and streets better. You can flip to OpenStreetMap yourself
  without waiting for a failure.
- **What you need to do:** `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` is built
  into the app, so **redeploy (rebuild) Xtend in Dokploy** after adding it.
  Then open `/api/health` and check `google_maps_browser` is `true`. No
  migration.

## 2026-12-09 (Supervisors approve stores)

### A supervisor approves or declines their own team's store requests (migration 0122)
- **What was done:** a supervisor can now answer a store suggested by someone
  on their own team: Approve adds the store (or uses the existing one) and
  allocates it to that person; Decline adds nothing and sends a note. Store
  requests is now in the supervisor's menu. A supervisor never sees another
  team's requests. The on/off switch stays with admins.
- **The impact:** stores are added faster, without waiting for an admin. The
  supervisor already got the notification when the request was sent.
- **What you need to do:** run `supabase/migrations/0122_supervisor_approves_store.sql`
  on the VPS, then redeploy Xtend in Dokploy.

## 2026-12-09 (Supervisor welcome tour)

### A short tour for supervisors on their first sign-in
- **What was done:** a supervisor who signs in to the dashboard for the first
  time sees a short tour, one card per part of the dashboard: Overview,
  Attendance, Live monitor and Movement, Store visits and Marketer reports,
  Alerts, Messages, Staff and Store allocation, Schedules and Leave, Ask Xtend
  and the Guide. Each card has Next, Back and Skip.
- **The impact:** new supervisors learn what is where without being shown.
  It shows once: finishing or skipping both mark it done. It reuses the same
  "welcome done" mark the staff walkthrough uses, so supervisors who have
  never had it marked will see it once after this update.
- **What you need to do:** redeploy Xtend in Dokploy. No migration.

## 2026-12-09 (Collapsible sections)

### Sections on the dashboard pages can be collapsed
- **What was done:** every section heading on the dashboard pages that use
  the shared page look (Attendance, Overview, Tracking, Visits, Alerts,
  Integrity, Leave, Messages, Marketer reports, Excuses, Notifications,
  Monitor, Store requests and the AI settings) now has a small arrow button.
  It hides or shows what is under that heading.
- **The impact:** long pages are easier to scan: collapse what you do not need.
  Xtend remembers each choice on that browser, per page.
- **What you need to do:** redeploy Xtend in Dokploy. No migration.

## 2026-12-09 (Add a store on Home)

### "Add or suggest a store" next to the store pickers
- **What was done:** a link, "Store not on the list? Add or suggest a store",
  now sits in the clock-in store list, the check-in store list and under the
  Check in button on Home. It opens the Add a store page, which now goes back
  to Home.
- **The impact:** staff who cannot find their store can suggest it right where
  they are stuck, instead of looking for it on the You page.
- **What you need to do:** redeploy Xtend in Dokploy. No migration. If the
  office has suggesting switched off, the page tells them so.

## 2026-12-09 (Attendance layout)

### "Not clocked in today" and "Late today" now sit under Day by day
- **What was done:** the two panels moved from above the calendar to below
  the Day by day list.
- **The impact:** the Attendance page opens on the figures, the calendar and
  the list of who clocked in; the long not-clocked-in list is at the bottom.
- **What you need to do:** redeploy Xtend in Dokploy. No migration.

## 2026-12-09

### Attendance lists only people who clocked in
- **What was done:** the Day by day list on Attendance now shows only
  people who clocked in. Absent days and leave no longer fill it.
- **The impact:** the list is shorter and shows who actually came. People who
  did not clock in are still on the "Not clocked in today" panel, in the
  Absent count, and under the Absent status button.
- **What you need to do:** redeploy Xtend in Dokploy. No migration.

## 2026-12-10

## 2026-12-08

### New people join a supervisor's team by themselves (migration 0123)
- **What was done:** on **Teams → Everyone at once** there is now a ticked box,
  **Also add people who join later**. With it ticked, pressing the button
  moves everyone in the group now and saves a standing rule: from then on, a
  new marketer, a new merchandiser, or anyone at the store you picked (as
  chosen) reports to that supervisor by themselves the moment they are
  created, or when they are given their role or home store. **Only for
  people who join later** saves the rule without moving anyone today. The
  rules are listed under **Joins by itself**, each with **Remove** (people
  already on the team stay). A store rule wins over an all-marketers rule.
  Nobody who already has a supervisor is moved by a rule, and a supervisor
  who is deactivated gets nobody new. Rules are written to the audit log.
- **The impact:** you set it up once. New staff you add (or a supervisor adds)
  land on the right team with no extra step.
- **What you need to do:** run `supabase/migrations/0123_team_rules.sql` in
  Supabase, then deploy. Until it is run, the box is ignored and a message
  says so.

### Saving a store that shares its name with another
- **What was done:** when two stores had the same name (spacing and
  punctuation ignored, for example "Market Square, Delta Mall" and "Market
  Square Delta Mall"), saving changes to either one failed with "is already
  added", even when the name was not touched. The check now runs only when
  the name is actually being changed to one already taken.
- **The impact:** you can save a store's location, address and radius again.
- **What you need to do:** redeploy Xtend in Dokploy. Then open Outlets,
  search "delta mall", and delete or merge the extra copy so only one is left.

## 2026-12-08

### Give a supervisor a whole group at once, and see attendance under each person (no migration)
- **What was done:** on **Teams** there is a new **Everyone at once** panel.
  Pick **All marketers**, **All merchandisers** or **Everyone (all stores)**,
  choose "in all stores" or one store, choose the supervisor and press the
  button. You confirm once and everyone in that group is put on the
  supervisor's team, with no names ticked. Picking a store covers the people
  whose home store it is and the people allocated to it. People already on
  another supervisor's team are moved. Under each person on **Teams** and
  **Staff** there is now a row of squares showing their last 7 days of
  attendance (colour and a letter: L late, O off site, A not in, – day off,
  Lv leave). Tap a square to open that day, or **All attendance**. A
  supervisor sees the same squares for their own team.
- **The impact:** setting up a supervisor with every marketer takes one tap
  instead of ticking hundreds of names, and a supervisor sees how each person
  has been doing without opening the Attendance page.
- **What you need to do:** deploy. Note it is a one-time assignment: a
  marketer who joins later is not added automatically, so run it again (or
  put them on the team on Staff). Tell me if you want new people to join a
  supervisor's team automatically.

## 2026-12-06

### Selfies are saved smaller, as WebP (no migration, no new app build)
- **What was done:** the selfie taken for clocking in and out, and for
  checking in and out of a store, is now compressed on the phone into a WebP
  picture (about a third smaller than the JPEG it was before, at most about
  110 KB, 640 pixels wide, plus the small thumbnail) before it is uploaded
  and stored. iPhones cannot make WebP in the app, so they keep sending JPEG
  as before (Xtend checks what the phone really produced). Profile photos
  follow the same rule. Older selfies stay as they are.
- **The impact:** less mobile data for staff on poor connections, faster
  uploads from the field, and less storage used on your server over time.
  The admin pages, the photo check and exports work with both formats.
  Report, stock-count and place-naming photos are unchanged for now.
- **What you need to do:** deploy. The phone app loads Xtend from your
  website, so Android phones start using WebP as soon as they open the app
  after the deploy. Nothing else to run.

## 2026-12-04

### Staff can suggest a store; you approve it and it is allocated to them (migration 0121)
- **What was done:** merchandisers and marketers now have **You → Add a store**
  on their phones. They paste the store's Google Maps link and type its name
  and address. You and their supervisor get a notification. On the new
  **Store requests** page (Setup menu, admins) you check the pin on Google
  Maps, set the store's area (150 m unless you change it) and press
  **Approve and allocate**: the store is added to Outlets and allocated to
  the person who sent it, and they get a message. **Decline** adds nothing and
  sends your note. If the store name is already added (spacing and capitals
  ignored), nothing is added twice: they are allocated to the existing store.
  A switch at the top of Store requests turns the whole feature on or off.
  Off: staff no longer see **Add a store** and new requests are refused;
  requests already sent can still be answered. Each person can have 5 waiting.
- **The impact:** stores found in the field reach Xtend without you typing
  them, and the person who found it is the one allocated, so their clock-in
  and store check-ins work there at once.
- **What you need to do:** run migration `0121_store_requests.sql` in
  Supabase, deploy, and give the people the new app page (it is part of the
  web app, no new phone build). It is on by default; use the switch on Store
  requests to turn it off.

## 2026-12-02

### Store search ignores spaces, and the same store cannot be added twice (no migration)
- **What was done:** searching Outlets (and Store allocation) now finds a store
  whether or not you type the spaces: "justriteogba", "just rite" and
  "Justrite Ogba" all find Justrite Ogba. Capitals, dashes and commas do not
  matter either. Adding a store now compares its name with every store
  already added in the same way. If it is already there, Xtend says so and
  shows that store with **Edit this store**, so you can set its location
  instead. The same rule applies when a store is renamed, when Ask Xtend adds
  a store and when a list is imported.
- **The impact:** no more duplicate stores because of a space or a capital
  letter; the existing store is one tap away.
- **What you need to do:** deploy. If you already have duplicates, use
  Delete on the extra one (or deactivate it).

### A live monitor page: where everybody is, and are they all right (migration 0120)
- **What was done:** a new page, **Live monitor** (in the side menu under
  Attendance), for you and for supervisors (supervisors see only their own
  team). It lists everyone clocked in right now and says, judged on the last
  15 minutes (you can choose 10 or 30): who is **on the move**, who is
  **still**, who has **not been heard** (phone off, no data or the app
  closed) and who has **location off**. Each person shows the store they are
  at, when they were last heard, battery, whether their data is on (it says
  off when uploads are waiting on the phone) and a short line on the likeliest
  reason. A strip of 15-minute blocks shows their day so far, and each card
  has Follow live, Today's trail and Call. It refreshes by itself every 5
  minutes. Staff are not told about it.
- **The impact:** you can look at one page and see the whole field team. A
  phone that is off and a phone with no data look the same from the office,
  so the page says "Phone off, no data, or the app is closed", unless the
  battery was nearly flat or the phone last said its data was off.
- **What you need to do:** run migration `0120_live_monitor.sql` in Supabase,
  then deploy. Tell me what else you want on this page and I will add it.

### Internal: the camera check now matches the "back camera when it fails" button (no migration)
- **What was done:** the camera now offers **Use the back camera** only when
  the front one is slow, fails or shows black (added in the last two
  changes). The automatic check that guards "staff cannot switch cameras"
  said there must be no switch at all, so it was failing. It now checks the
  real rule: the front camera is the default and the only switch is the
  one that appears when the camera has trouble.
- **The impact:** nothing changes for staff; it keeps the check green.
- **What you need to do:** nothing.

### The dashboard's side menu is full length and scrolls with the page (no migration)
- **What was done:** the side menu on the dashboard was a box of its own,
  one screen tall: scrolling over it moved only the menu, and below the
  first screen of a long page the menu stopped. Now the menu is as tall as
  the page and scrolls with it, so the whole page moves as one. The account
  block (your name, View as, sign out) stays at the bottom of the screen so
  it is always in reach. The cause was a page style that stopped anything
  "sticky" from sticking; fixing it also makes the bars that were meant to
  stay in view do so: the bulk-action bars on Alerts and Integrity, the
  save bar on the stock count form and the dashboard's top bar on phones.
- **The impact:** a long page (Attendance, Staff, Outlets) scrolls smoothly
  with one swipe anywhere, including over the menu.
- **What you need to do:** redeploy. It is a website change; no app update.

### The camera no longer hangs on slow phones, and offers the back camera when the front one fails (no migration)
- **What was done:** an Infinix Hot 7 Pro sat on "Starting the camera…" and,
  when it did open, showed only black with "The photo is too dark". Now: the
  camera is given at most 9 seconds to open (then Xtend says so instead of
  waiting for ever, and tries a simpler request first); a completely black
  picture is recognised as a camera showing nothing, not a dark room; and
  when the front camera is slow, fails or shows nothing, a button **Use the
  back camera** appears (and **Use the front camera** to go back). It is only
  offered then, not in the normal flow, so the selfie rule stays: the person
  still takes the photo live in the app, never from the gallery. A clock-in
  taken with the back camera is marked "back camera" in the record's details.
- **The impact:** staff with slow or faulty front cameras can clock in
  instead of being stuck; nothing changes for phones whose camera works.
- **What you need to do:** redeploy (it is a website change, so phones get
  it without a new app). If you want the back-camera button shown to
  everyone all the time, tell me; it is off by design because the selfie
  should show the person's face.

## 2026-12-01

### New: the new phone app must be installed as soon as it is released
- **What was done:** before, an old phone app was only stopped after three
  "Please update Xtend" reminders (about six days) plus 24 hours. Now, the
  moment a new Android or iPhone app is published, anyone still on an older
  one sees only **Install the new Xtend app** with a **Get the new app**
  button, until they install it. This is a switch on **Updates → Make
  people update → Require the new app as soon as it is released**, on by
  default. Switch it off to go back to the reminders-then-stop rule.
- **The impact:** everyone runs the newest app (with the latest tracking and
  fixes) from the day it is out. Installing it opens Xtend again straight
  away; their account and anything waiting to send are kept. The download
  page is never blocked. People on an older app show as **Must update** on
  the Updates page.
- **What you need to do:** run migration **0119** (see "Waiting on you").
  Until you do, the old reminders rule stays. No new app build. Note: on
  iPhone this only works once `IOS_APP_URL` and `IOS_LATEST_BUILD` are
  set, as before.

### Fixed: "no signal" alerts no longer called "location permission off"
- **What was done:** when a phone allowed Xtend but could not find where it
  was (Location switched off, or no GPS signal), the alert you received said
  the person had turned the location permission off. That was wrong and
  could make you blame someone whose phone simply had no signal. These now
  come in as their own kind of alert: **No location** ("Phone could not find
  its location (Location off or no signal)"). **Permission off** is kept
  only for someone who refused Xtend the location permission.
- **The impact:** Alerts, the live alert feed, Ask Xtend and Check an excuse
  all tell the two apart, so you can see whether it was the person or the
  phone's signal. Alerts already recorded keep their old label.
- **What you need to do:** run migration **0118** (see "Waiting on you").
  Until you do, these problems are still recorded the old way. No new app
  build.

### Fixed: stuck on "Getting your location…" for ever; no more camera switch
- **What was done:** when a phone's location failed for a reason other than
  permission (Location switched off, no GPS signal, or a location that was
  too rough), Xtend started searching again straight away, again and again.
  The person only ever saw "Getting your location…" and never the reason or
  the steps to fix it, so they could not clock in. Now the search stops and
  shows what is wrong and what to do. It only restarts by itself when the
  person has just allowed a location permission they had refused. Also, the
  camera no longer has the switch button: selfies always use the front
  camera. Shelf, product and place photos still use the back camera, which
  the app chooses.
- **The impact:** staff whose phone cannot find its location now see why
  (for example "Location is turned off on this phone" with the steps), fix
  it, and clock in. Nobody can turn the selfie camera round.
- **What you need to do:** deploy. No migration, no new app build.

### The camera opens faster, helps with the photo, and the app says why the location is slow
- **What was done:**
  - The camera opens the same camera the phone used last time straight
    away, and is ready as soon as the first picture shows.
  - On the selfie camera there is now an oval to put your face in, and a tip
    at the top: "Put your face in the oval, face a light and hold still". If
    the picture is too dark, too bright or blurred, the tip says so before
    the person presses, so the first photo is a good one.
  - Home's location is reused when someone clocks in within 45 seconds of
    opening the app, so the camera button works at once instead of waiting
    for the GPS again. When the app comes back to the screen, Home quietly
    reads the location again.
  - When finding the location takes more than 6 seconds, Home shows a
    checklist instead of the grey loading bar. It covers whether Xtend is
    allowed to use the location, whether Location is turned on, the
    internet, the GPS signal and how rough the location is, and battery
    saver in the phone app. Each item gets a tick or a cross, and every
    cross comes with numbered steps for Android or iPhone. The camera shows
    the main reason and the first thing to do.
- **The impact:** fewer staff stuck on "Getting your location…" without
  knowing why, fewer calls to the office about it, and fewer selfies
  refused for being too dark or blurred.
- **What you need to do:** nothing but deploy. No migration, no new app
  build.

## 2026-11-27

### All migrations run (no code change)
- **What was done:** "Waiting on you" updated: every migration up to 0117
  is run in Supabase (you confirmed), and the Android signing secrets are
  set (the latest app builds are signed). Both are off the list.
- **The impact:** the database has every feature built so far: on-site
  checks with Google, the location-off warnings, the clock-in photo on
  store check-ins, forced app updates and System → Problems.
- **What you need to do:** nothing for this. The rest of "Waiting on you"
  still stands.

### Scheduled jobs set up (no code change)
- **What was done:** you added the three scheduled jobs in Dokploy (the
  five-minute alerts, the morning no-show check and the night clean-up), so
  "Waiting on you" no longer lists them.
- **The impact:** reminders, supervisor alerts and clean-ups run on time on
  the new server. If the GitHub copy of the alerts job is still on, set the
  repository variable `JOBS_ON_VPS` to `true` so it does not run twice.
- **What you need to do:** after about 10 minutes, open **System →
  Problems**: **Five-minute alerts and reminders** should say **Running**.
  The two daily jobs show **Running** after their first run (09:30 and
  03:20 Lagos time). Tell me if any says **Has not run on time**.

### Faster and lighter: less repeated work, smarter caching, less battery (no migration)
- **What was done:** (1) the staff app asked the database for the person's
  stores twice on every page, and the X Metrics switches twice; now once
  per page load. (2) The phone tracker's uploads, the health check and
  signed-out pages no longer make a needless call to Supabase's sign-in
  service on every request. (3) A clock-in answers the phone sooner: its
  checks are saved together, and the alerts to supervisors go out just
  after the phone has its answer. (4) The staff Home page downloads less
  at first: the camera and pop-ups load in the background right after the
  page shows (and are kept for offline), and "name this place" loads only
  when it is needed. (5) Background checks that ran every 3 to 15 seconds
  (waiting uploads, network, notices, the setup card) now pause while the
  app is in the background, so a phone in a pocket is not woken for
  nothing; they run at once when the app is opened again. (6) Four copies
  of the same distance calculation became one.
- **The impact:** pages and clock-ins respond a little faster, especially
  on weak networks; less load on the server and Supabase; less battery
  used on staff phones. Nothing looks different.
- **What you need to do:** redeploy. No migration, no app build.

### Problems are caught, recorded and shown on System; Xtend keeps working (migration 0117)
- **What was done:** every fault is now caught and handled the same way:
  written to the server log (without passwords or keys) and recorded on a
  new **System → Problems** panel, grouped so the same problem again adds
  to its count. Crashes and background errors on phones and browsers are
  recorded too, with the code staff read out. The five-minute alerts job
  runs each step on its own, so one failing (say, store reminders) no
  longer stops the others (notifications, location-off alerts); the panel
  shows each scheduled job as **Running**, **Last run failed** (with the
  reason) or **Has not run on time**. Every server route now answers a
  fault with a plain message the app can show, never an error page, and
  sign-out pages still send people to the login page if something fails.
  The health check never crashes and, for the deploy check, reports the
  problem counts.
- **The impact:** problems are spotted quickly from System instead of by
  a phone call, a broken part of a job no longer takes the rest down with
  it, and staff see a clear message instead of a blank or broken screen.
- **What you need to do:** run `supabase/migrations/0117_error_log.sql` in
  Supabase (after 0116) and redeploy. Then look at **System → Problems**
  now and then; until 0117 runs, the panel says to run it. No app build.

## 2026-11-26

### Easier to read: bigger small text, darker colours, and text that follows the phone's setting (new app build, no migration)
- **What was done:** from the Apple design review: (1) the smallest text in
  the staff app (calendar words and day labels at 9 and 10 px) is now 11 px,
  the smallest Apple allows on phones; (2) grey, green and orange-warning
  text are darker, so small text in them is easy to read (all now 5:1 or
  better against their background; before, 3.1:1 to 4.4:1); (3) Xtend now
  follows the phone's text-size setting: make the text bigger on the phone
  and Xtend's text grows with it, up to twice the size, on iPhone at once
  and on Android with the new app build. The staff guide says how ("The
  writing is too small for me").
- **The impact:** staff with weaker eyesight, or working in bright light
  outside, can read every word; nothing else moves at the normal text size.
  Warning badges look a little browner, success text a little deeper green.
- **What you need to do:** redeploy, and publish the new Android app build
  (for the text size on Android). No migration.

### Ask Xtend can add a store from a Google Maps link, and the link gives the right address (no migration)
- **What was done:** (1) Ask Xtend had no way to add a store, so when you
  asked it to add one from a Google Maps link and allocate it, nothing was
  added even though it said it was done. Now it can: say "add this store and
  allocate it to Kemi: <link>" and it shows a card with the store's name,
  address, location and who it goes to; press **Add and allocate** and the
  store is added to Outlets and allocated. If a store with that name, or
  one within 50 m, is already there, the card says so. (2) Ask Xtend can no
  longer claim something is done when nothing was changed: if it says so
  without a card, its answer ends with "Note: this answer did not change
  anything…". (3) A pasted Google Maps link now fills in the address Google
  Maps shows for that place. Before, when the link had only the shop's name,
  the address came from the nearest street (or a store already in Xtend
  near the pin), so it could differ.
- **The impact:** stores added from links have the right address, and Ask
  Xtend's answers never say a change was made when it was not.
- **What you need to do:** redeploy. The right address needs
  `GOOGLE_MAPS_API_KEY` with **Places API (New)** turned on. Add the store
  you asked about again (on Outlets, or through Ask Xtend and press the
  card's button). No migration.

### The clock-in photo is the store check-in photo too (migration 0116)
- **What was done:** when a marketer clocks in at a store, Xtend also checks
  them in there, but that check-in showed no photo. Now the clock-in selfie
  is saved as the check-in photo as well, so it shows on the clock-in and
  on the store check-in (Attendance, the person's day, Store visits). Check-
  ins already made this way get their clock-in photo when the migration
  runs. The same photo still cannot be used for any other check-in.
- **The impact:** every store visit that started with a clock-in has its
  photo; nothing to take twice.
- **What you need to do:** run `supabase/migrations/0116_clock_in_photo_checks_in.sql`
  in Supabase (after 0115). No new app build, nothing to redeploy for this.

### The phone rings when a marketer leaves a store without checking out (new app build, no migration)
- **What was done:** while a marketer is checked in at a store, the Xtend
  app watches their position every 20 seconds. When they step outside the
  store's area without checking out, the phone rings like an alarm: **"Check
  out before you leave. You are leaving <store> without checking out. Go
  back and check out there."** On Android it uses the alarm sound and keeps
  ringing and vibrating until they open it; if they are still outside two
  minutes later, it rings again. On iPhone it rings at once and again every
  minute. Checking out, or going back into the store, stops it. It works
  with the app closed and without network (the phone knows the store).
  The 20-minute "Still at the store?" reminders carry on as before.
- **The impact:** marketers check out at the store, before they leave, so
  each visit's time in the store is right.
- **What you need to do:** redeploy, and **publish the new Android and
  iPhone app builds**. No migration.

### Marketers' clock-in finds their store by itself (no migration)
- **What was done:** when a marketer taps **Clock in**, Xtend first reads
  where they are and matches it with the stores allocated to them (home or
  allocated). Standing in one of them: the camera opens at once for that
  store, and the selfie clocks them in and checks them in there. Only when
  their location matches none of their stores (after also asking Google,
  in case a pin is wrong) does it show their stores: **"Your location does
  not match any of your stores. Pick the store you are at."** A marketer
  with no store allocated sees **"No store is allocated to you. Ask your
  admin to allocate a store to you. You can clock in once a store is
  allocated."** with a **Message the admin** button, as soon as they open
  Xtend, and cannot clock in.
- **The impact:** one tap less for marketers at their store, and the right
  store every time; nobody can clock in with no store allocated. The list
  no longer pops up by itself every morning.
- **What you need to do:** redeploy. Allocate a store to every marketer
  (**Outlets → Allocate staff**, or **Store allocation**). No migration, no
  new app build.

### Location turned off during a shift is noticed (migration 0115, new app build)
- **What was done:** no app can see where a phone is while its location is
  switched off. So Xtend now notices when it happens instead. If someone
  turns location off while clocked in, the Xtend app on their phone shows
  **"Turn your location back on"** (tapping it opens the location settings
  on Android), and asks again every ten minutes until it is back on. Xtend
  records when it went off, when it came back, and the last place it had
  before. On **Movement** they show **Location off since 10:42** in the
  on-shift list, and their day lists each time under **Worth a look**
  ("Location turned off 10:42 to 11:15 (33 min). Last seen at …"). If it
  stays off for 15 minutes, their supervisor and the admins get a
  notification **"<name>'s location is off"** with where they were last
  seen. Clocking out ends it. Admins change the 15 minutes (0 for never)
  on **Movement**, under the on-shift list.
- **The impact:** going "dark" on purpose during work is no longer silent:
  the person is asked to fix it straight away, the supervisor knows within
  15 minutes, and the record shows exactly how long it was off. Staff are
  only told to turn it back on, not who is told.
- **What you need to do:** run `supabase/migrations/0115_location_off.sql`
  in Supabase (after 0114), redeploy, and **publish the new Android and
  iPhone app builds** (the phone part is in the app). Add "location stays
  on during working hours" to the staff's terms of work.

### Xtend checks the store with Google before saying "You are off site" (migration 0114)
- **What was done:** when a store's pin says someone is off site, Xtend now
  asks Google where that store really is (its name with its address, checked
  against the address on its own, so a branch of the same chain elsewhere
  does not count). If Google puts the store where the person is standing,
  the clock-in or store check-in goes through as on site, instead of "You
  are off site". Google's answer is saved per store and asked again only
  when you change the store's name or address, or after 90 days, so it
  costs very little.
- **The impact:** a wrong pin (a wrong Google Maps link, a pin on the wrong
  street) no longer stops people who are really in the store, like the
  person 849 m from Roban store Agbani road. Someone really away from the
  store is still refused. You get a notification **"Check the pin for …"**
  (at most once a day per store), and on **Outlets** the store shows
  **Check the pin** with how far Google puts it from the pin, and a button
  **Use Google's spot** that moves the pin there. A **Pins to check** count
  shows at the top. Staff see nothing new: it just works.
- **What you need to do:** run `supabase/migrations/0114_store_google_check.sql`
  in Supabase (after 0113) and redeploy. It needs `GOOGLE_MAPS_API_KEY`
  set with **Places API (New)** and **Geocoding API** turned on (the same
  key the place names use). A store needs its address filled in for Google
  to check it. No new app build needed.

### Old phone apps must update after the last reminder (migration 0113)
- **What was done:** when a new Xtend phone app comes out, everyone on the
  old one is still told three times (once when it comes out, then every two
  days). The third notification now says **"Last reminder: update Xtend
  now"**. If they still have not updated 24 hours after it, the old app shows
  only **"Install the new Xtend app"** with a **Get the new app** button, and
  nothing else works until they install it. As soon as the new app is
  installed, Xtend opens normally again. You control it on **Updates →
  Make people update**: switch it off to go back to reminders only, or
  change the 24 hours (0 to 720). On the "Who is on which version" list,
  people whose old app has stopped show **Must update**.
- **The impact:** nobody can stay on an old phone app for weeks. Their
  account and anything waiting to send are kept when they update. The
  download page is never covered, so the button always works. Every change
  to the switch is in the audit log.
- **What you need to do:** run `supabase/migrations/0113_force_app_update.sql`
  in Supabase (after 0112) and redeploy. It is on as soon as it is run. No
  new app build needed.

## 2026-11-25

### The office says where the person is when it clocks them in (migration 0112)
- **What was done:** when you clock someone in or out, or check them in or
  out of a store, on **Fix today's record**, you now choose **Where is …?**:
  **At the store** (as before), **Where their phone was** (the last place
  their phone reported today) or **Pick on the map** (tap the spot, drag the
  pin, or paste a Google Maps link they send you). It shows how far that is
  from the store before you confirm.
- **The impact:** the record shows where the person really was, not just
  the store's pin. A spot outside the store's area is recorded as off
  site, with the distance, so office entries stay honest. The location is
  in the audit log.
- **What you need to do:** run `supabase/migrations/0112_office_entry_location.sql`
  in Supabase and redeploy. No new app build. Until it runs, office entries
  use the store's pin, as before.

### Let one person clock out early, or hold them (migration 0111)
- **What was done:** on each person's day (Attendance → tap their name)
  there is now a switch, **Hold clock-out until their time**. On (the
  normal setting): they cannot clock out before their clock-out time. Off:
  they can clock out now, and they get a notification saying so. It stays
  off until you turn it on again. Admins, HR and the person's own
  supervisor can switch it.
- **The impact:** when someone has to leave early (sick, an emergency, an
  errand for the office), you turn their hold off instead of clocking them
  out yourself. Their clock-out is still their own selfie and location, and
  it is still marked as early. Every switch is in the audit log.
- **What you need to do:** run `supabase/migrations/0111_clock_out_hold.sql`
  in Supabase (after 0109) and redeploy. No new app build. Remember to turn
  the hold back on afterwards if you want them held again the next day.

### A short video for TECNO, Infinix and itel phones
- **What was done:** a video of about a minute and a half, with a
  voice-over, showing the two steps on these phones: turn on Auto-start for
  Xtend in Phone Master, lock Xtend in the recent apps, then tap **I did
  both**. On those phones the setup card has a **Watch how** button that
  plays it right there, and the staff guide shows it too. The file is
  `public/guide/xtend-tecno-setup.mp4`, so you can also send it on
  WhatsApp.
- **The impact:** staff can follow the steps on their own, without you
  visiting each phone.
- **What you need to do:** redeploy. The **Watch how** button comes with the
  new Android build (the one with the Auto-start step).

### Limits on how much each person can use the AI
- **What was done:** every AI answer is paid for by your key, so each
  person now has a limit per hour and per day: 15 an hour and 40 a day for
  the staff helper, 40 an hour and 200 a day for Ask Xtend, to start. You
  can change them on **Settings → AI keys → Limits per person**, which also
  shows how many answers were given today and to how many people. The
  counts are kept in the database, so they hold even when the server
  restarts.
- **The impact:** a phone stuck sending messages, or someone misusing an
  account, cannot run up your AI bill. Past the staff helper's limit the
  office answers the message instead; past Ask Xtend's, the person is told
  when they can ask again.
- **What you need to do:** run `supabase/migrations/0110_ai_limits.sql` in
  Supabase and redeploy. Adjust the limits if you like.

### Nobody can clock out before it is time (migration 0109)
- **What was done:** tapping **Clock out** before your clock-out time no
  longer works. The app says **Not time to clock out yet** and the time
  you can clock out from. Your clock-out time is your **Can clock out from**
  time (Staff → Edit details), or, when none is set, 15 minutes before the
  end of your day. Marketers are offered their store work instead: **Check
  in at a store**, or **Check out of** the store they are in. The **Clock
  out** line on Home reads "From 18:00" until then. The server refuses an
  early clock-out too, even one saved with no signal and sent later.
- **The impact:** staff can no longer leave early and clock out on the
  way. When someone really must leave early (sick, an emergency), the
  office clocks them out with **Fix today's record** on their day (or Ask
  Xtend), with a reason.
- **What you need to do:** run `supabase/migrations/0109_no_early_clock_out.sql`
  in Supabase and redeploy. No new app build. Check that everyone's hours
  are right on Staff first, since a wrong end time now keeps them from
  clocking out. To go back to only flagging early clock-outs, run
  `update public.system_settings set block_early_clock_out = false;`.

### A fake GPS app locks the person out
- **What was done:** when a phone reports that its location comes from a
  fake-GPS app (at clock-in, or from the app's positions during the
  shift), that merchandiser or marketer is paused at once. They are signed
  out on every page, their phone stops sending positions, and the login
  page says **Your account is paused. Contact your supervisor or admin.**
  They are not told why. The clock-in that showed it is kept, with its
  photo, and the "fake GPS app in use" flag is on Integrity, so you have
  the evidence when you question them. You (and their supervisor) get the
  flag alert. When you are done, open **Staff**: they show **Paused: fake
  GPS app**; press **Unpause** (admins, or their own supervisor). Lifting
  it is written to the audit log.
- **The impact:** nobody can carry on working with a fake location.
  Detection relies on the Xtend Android app (it reads Android's own
  fake-location flag); iPhones and browsers cannot report it, so they are
  not paused this way.
- **What you need to do:** run `supabase/migrations/0108_pause_on_fake_location.sql`
  in Supabase and redeploy. No new app build is needed.

### Can a clock-in happen without its location and photo? Can one be lost?
- **What was checked:** whether anyone can clock in without the server
  getting where they were and their selfie, and every way a clock-in could
  go missing between the phone and the server.
- **What I found:**
  - The server cannot store a clock-in without its position (latitude,
    longitude and accuracy are required) or without a selfie taken in the app
    just now, checked, and never used before. The only clock-ins with no photo
    are the ones a supervisor or admin enters for someone (Fix today's record),
    and each of those is in the audit log with who did it.
  - Three ways a clock-in could be lost or go wrong, now fixed:
    1. A clock-in saved with no signal was deleted after 8 failed tries to
       send it, which a weak signal can use up in minutes. Saved positions had
       the same problem. They are now kept until the server takes them.
    2. On a phone shared by two people, a clock-in one person saved with no
       signal was sent as the other person when they signed in. Each saved
       item now remembers who saved it and is only sent as them.
    3. A clock-out saved with no signal at 18:20 and sent after midnight was
       recorded on the next day. It now keeps the day it was taken (0107).
  - What remains by design: a clock-in saved with no signal must reach the
    server within 24 hours, or it cannot be accepted and the person is told
    to clock in again; a clock-in the server refuses (off site, no store
    picked) is not recorded and the person is told why; clock-in photos are
    deleted after 14 days (the place and the time stay);
    someone could still try to fake their position, which the integrity
    checks flag but cannot always prove.
- **What you need to do:** run `supabase/migrations/0107_offline_clock_day.sql`
  in Supabase and redeploy. No new app build is needed for these three.

### TECNO, Infinix and itel phones are walked through Auto-start and the lock
- **What was done:** the Xtend app now knows when it is on a TECNO, Infinix
  or itel phone. Before such a phone can clock in, Xtend shows **Auto-start
  and lock Xtend** with the steps: tap **Open Auto-start** (it opens Phone
  Master's Auto-start screen) and turn on Xtend, then open recent apps and
  pull Xtend down until a lock shows, then tap **I did both**. It is asked
  once per phone (again if the app is reinstalled). Android does not let an
  app check these two settings, so the person confirms them.
- **The impact:** on the phones that most often go quiet, staff set them up
  before they start, without you having to visit each phone.
- **What you need to do:** this is in the phone app: publish the new
  Android build and ask staff to install it. Phones on older app versions
  are not asked.

### Movement tracking: fixes for phones that went quiet
- **What was done:** I went through how movement gets from a phone to the
  office and fixed what made it go quiet or lose positions:
  1. An Android phone lying still with the screen off stopped sending,
     because its 2½-minute timer pauses while the phone sleeps. It now also
     sets a phone alarm that wakes it (in deep sleep Android may hold it to
     about 10 minutes). The same alarm restarts the tracker if the phone
     stopped it.
  2. Standing still indoors, it reused a position up to 10 minutes old or
     saved nothing. It now asks the phone for a fresh position.
  3. If the server ever refused the phone's tracking pass, the phone threw
     away every position it had saved offline. They are now kept and sent
     with the next shift.
  4. After clock-out, a phone that still had offline positions to send also
     kept collecting new ones. It now stops collecting at clock-out and only
     sends what it saved during the shift.
  5. iPhones only recorded after a 50 m move, so someone in one store all
     morning sent nothing. They now record every few minutes standing still.
  6. A position saved offline by the open app page was timed when it was
     saved, not when it was taken. Fixed.
  Positions saved with no signal were already kept and sent when the
  signal is back (that part worked; the server accepts them at any age).
- **The impact:** fewer "Updated 1 h ago" gaps; no lost offline movement;
  no tracking after clock-out.
- **What you need to do:** these are in the phone app, so publish the new
  Android build (and iPhone build) and ask staff to install it. On Tecno,
  Infinix and itel phones also turn on **Auto-start** for Xtend and lock it
  in recent apps (see the admin guide, Movement). Redeploy the website too.

### The attendance map shows each person's photo and name
- **What was done:** on Attendance → **Map**, every clock-in and clock-out
  is now the person's profile photo (or their initials if they have none)
  with their name underneath. The ring is green when they were at the
  store and orange when not, and a small **IN** / **OUT** badge says which
  it was. Tap a pin for the time and the distance from the store.
- **The impact:** you can tell at a glance who is where, instead of
  tapping each dot.
- **What you need to do:** redeploy. Staff without a profile photo show
  initials; they add one under You → Take your photo.

### Nobody can clock in off site
- **What was done:** clocking in, or checking in at a store, now only
  works at the store. Anyone who tries from somewhere else gets a pop-up,
  **You are off site**, every time they try. It names the store they must
  go to (a merchandiser's nearest store, or the store a marketer picked to
  start at), says how far away it is, and has a **Directions** button that
  opens the way in Google Maps. Once there they tap **I am at the store**
  and carry on. The phone stops them before the selfie, and the server
  refuses an off-site clock-in even if the phone is old or offline.
  Clocking out and checking out still work anywhere. The phone's accuracy
  gets up to 50 m of benefit of the doubt, so someone standing at the
  door is not shut out.
- **The impact:** no more off-site clock-ins. A store pinned in the wrong
  place will now stop everyone there, so check your store pins (Outlets →
  Check on Google Maps). Until a pin is fixed, a supervisor can clock the
  person in from their day page.
- **What you need to do:** run `supabase/migrations/0106_on_site_only.sql`
  in Supabase, then redeploy. No new phone app build is needed. To switch
  the rule off at any time:
  `update public.system_settings set block_off_site = false;`
  (`true` turns it back on).

### A retired AI model no longer stops Ask Xtend
- **What was done:** NVIDIA has also retired `openai/gpt-oss-120b`. Now,
  when the model you chose (or Xtend's default) has been retired, Xtend asks
  NVIDIA (or any OpenAI-format service) which models it offers today, picks
  the strongest one that answers, and uses it for that question and the
  ones after. Settings → AI keys shows the swap under **Now answering**.
- **The impact:** Ask Xtend and the staff helper keep answering when a
  service retires a model; you can still choose the model yourself.
- **What you need to do:** **redeploy** (your screen still shows the old
  message, so the last fixes are not live yet). Then ask Ask Xtend again.
  Afterwards, on Settings → AI keys, press **Test** next to the NVIDIA key
  and type one of the models it lists under **Which AI answers**, so the
  choice is yours rather than automatic.

### A Google Maps link now fills in the store's name and address too
- **What was done:** on Outlets, when you paste a Google Maps link of a
  store into **Or paste a Google Maps link**, Xtend now fills in the
  store's **name**, **address**, **latitude** and **longitude**. The name
  and address come from the link itself; when the link only has a
  position (a dropped pin), Xtend looks up the name and address at that
  spot on the map. Boxes you already typed in are kept, and if the link
  says something different, a **Use these** button lets you take its words.
- **The impact:** adding a store is one paste instead of typing three
  things. Always press **Check on Google Maps** before saving.
- **What you need to do:** redeploy. No migration and no new app build.

### NVIDIA retired the model Xtend used; Test now shows which ones work
- **What was done:** NVIDIA switched off `meta/llama-3.3-70b-instruct` on
  26 August 2026, and it was Xtend's NVIDIA default, so Ask Xtend got
  "error 410 … end of life". The NVIDIA default is now
  `openai/gpt-oss-120b`. When a model is unknown or retired, Ask Xtend now
  says so and tells you to press **Test**; **Test** then lists the models
  the service offers today, the strongest for Ask Xtend first.
- **The impact:** a retired model no longer leaves you guessing which name
  to type.
- **What you need to do:** redeploy. Then on Settings → AI keys, under
  **Which AI answers**, change the model for **both** Ask Xtend and the
  staff helper from `meta/llama-3.3-70b-instruct` to a current one (for
  example `openai/gpt-oss-120b`), press **Save**, then **Test**. If Test
  says it is not available, it lists names that are: copy one, Save, Test.

### Marketers' hours: 8:30 to 6:30, and they can clock out from 6:00
- **What was done:** each person can now have a **Can clock out from**
  time as well as their hours (Staff → Edit details). With hours 08:30 to
  18:30 and "can clock out from 18:00", clocking out any time from 6:00 pm
  is fine; before 6:00 pm it is marked as clocking out early. Clocking in
  after 8:30 is late, as before. Staff see "You can clock out from 18:00"
  under Your hours. Ask Xtend can set it too.
- **The impact:** marketers who finish between 6:00 and 6:30 pm are no
  longer marked as leaving early. People with no "can clock out from" time
  keep the old rule (more than 15 minutes before the end is early).
- **What you need to do:** run `supabase/migrations/0105_clock_out_window.sql`
  in Supabase, redeploy, then set the marketers' hours. Either ask Ask
  Xtend: "set all marketers to 08:30–18:30, they can clock out from 18:00"
  and press **Set hours** on the card, or change each person on Staff →
  Edit details.

### Ask Xtend works better with NVIDIA, and says what is wrong
- **What was done:** when Ask Xtend uses NVIDIA (or OpenAI, Gemini or
  OpenRouter) and the service refuses, Ask Xtend now shows what the service
  said and what to change, instead of "Something went wrong". Requests to
  NVIDIA are now shaped the way NVIDIA accepts (a shorter answer limit and
  simpler tool descriptions), and any refused question is tried once more
  in a simpler form before giving up.
- **The impact:** questions that failed with NVIDIA should now go through.
  If one still fails, the message names the cause: a key not accepted, a
  model name not known, your allowance used up, or the question refused.
- **What you need to do:** redeploy, then ask Ask Xtend again. If it still
  fails, send me the exact message it shows. On Settings → AI keys, press
  **Test** next to the NVIDIA key to check the key itself works.

## 2026-11-24

### Staff are told when the network is the problem
- **What was done:** Xtend now notices when a phone has no network or a
  weak one. Home shows **No network** or **Your network is weak**, says what
  that means (a clock-in is kept on the phone and only counts once it
  sends; store check-ins need network; the location is slower to find) and
  what to do: turn on Mobile data, check there is data on the line, move
  near the door or a window. When it comes back it says **Your network is
  back**. If a clock-in, store check-in or check-out fails because it could
  not reach the office, a pop-up says **Your network is not working**, with
  steps and a Try again button. If the location fails because the network
  is weak, it says so (**Weak network: your location is slow**) instead of
  telling them to change a phone setting. The staff guide and the AI helper
  explain it too.
- **The impact:** staff stop guessing why the app "is not working" when it
  is really their data or signal, and stop thinking a clock-in saved on the
  phone has already counted. Fewer calls to supervisors about it.
- **What you need to do:** nothing beyond redeploying. No migration and no
  new phone app build.

### The AI helper answers from a much richer staff guide, and from your notes
- **What was done:** the staff guide (You → How to use Xtend) is much
  fuller. Clock in now explains your hours and how marketers start the day
  at a store. A new **When Xtend stops you** section lists every pop-up
  (location, notifications, selfie, phone time, no stores, store not on the
  list and more) with the same steps the pop-up gives, for Android and
  iPhone. A new **Questions staff ask** section answers 19 common questions.
  The AI helper in Message support now reads this whole guide with every
  question, plus where the person is in their day (clocked in or not, the
  store they are checked in at, how many stores they have, their hours). On
  **Settings → AI keys** there is a new box, **What the AI should know**,
  where you write what the guide does not say; the helper and Ask Xtend
  both read it.
- **The impact:** once you add an AI key, staff get answers that match
  exactly what the app and the guide say, worded for their situation, and
  anything the guide and your notes do not cover goes to the office instead
  of a guess. Your notes are only ever read by the server, and every save is
  in the audit log.
- **What you need to do:** run `supabase/migrations/0104_ai_knowledge.sql`
  in the Supabase SQL editor (short, safe to run again), redeploy, then on
  Settings → AI keys add a key and fill in **What the AI should know**: who
  staff call for pay, leave or a broken phone, office hours, store rules,
  the products. Write only what staff may be told, never passwords or keys.
  No new phone app build is needed.

### Nobody can use developer tools to get into your data
- **What was done:** every browser can see two Supabase values in its
  developer tools: the project address and the public ("anon") key. That is
  normal for every Supabase app; the secret key never reaches a browser
  (checked earlier). What matters is what someone can do with the public
  key, so a copy of your database was built the way Supabase sets it up and
  attacked with it:
  - signed out, with only the public key: they read **nothing** (no staff,
    attendance, locations, photos, reports or stores), and can run nothing
    that acts with the database's own rights;
  - all photo and file storage is private;
  - one gap was found and closed: if Supabase self sign-up were left on, a
    stranger could make an account and read the store list, products, roles
    and X Metrics settings. Those now need an **active member of staff**, so
    a stranger's account, or a deactivated one, reads nothing;
  - and the public key's rights in the database are removed altogether, so
    even a future mistake cannot expose anything to it.
  A check (`scripts/check-anon-exposure.sh`) repeats this attack after
  every change.
- **The impact:** the values a hacker can see in developer tools give them
  nothing.
- **What you need to do:** run `supabase/migrations/0103_close_public_key.sql`
  in the Supabase SQL editor, then turn off self sign-up in Supabase (see
  "Waiting on you"). No redeploy needed for this one.

### Migrations 0099 to 0102 are in
- **What was done:** you ran 0099 (store check-out reminders), 0100 (working
  hours per person), 0101 (marketers start the day at a store) and 0102 (AI
  keys) in seven short parts; they are off the "Waiting on you" list.
- **The impact:** once the latest code is deployed, everything from today's
  changes works.
- **What you need to do:** redeploy if you have not since PR #109; make sure
  every marketer has stores allocated and their hours set on Staff; add an AI
  key on **AI keys** and press **Test**.

### Add AI keys yourself: OpenAI, Gemini, Anthropic, NVIDIA, OpenRouter
- **What was done:** a new admin page, **AI keys** (Setup menu). Paste a key
  for any of Anthropic (Claude), OpenAI (ChatGPT), Google Gemini, NVIDIA or
  OpenRouter (each has a **Get a key** link), press **Test** to check it
  works, then choose under **Which AI answers**:
  - **Staff helper**: answers staff in Support. It now also explains why
    something is not working and what to do (picking a store, no stores and
    sending Google Maps links, notifications, selfies, location, the phone's
    time), points them to the staff guide, and passes anything it cannot
    handle to the office;
  - **Ask Xtend**: answers you and supervisors.
  Keys are stored encrypted and never shown again (only the last 4
  characters); saving or removing one asks for your password, and each
  change is in the audit log. Photo checks and reading PDF invoices use the
  Anthropic key. The key set on the server before still works if you add
  nothing.
- **The impact:** you choose and pay for the AI you want, and staff get help
  even when the office is busy.
- **What you need to do:** run `supabase/migrations/0102_ai_providers.sql`
  in the Supabase SQL editor, redeploy, then add a key on **AI keys**.
  Optional: set `AI_KEYS_SECRET` (any long random text) on the server before
  adding keys; without it the existing service key protects them.

### Marketers start the day at a store, and the app explains every refusal
- **What was done:**
  - When a marketer opens Xtend before clocking in (or taps **Clock in**), a
    box asks **Pick the store you are starting at**, from their own stores,
    nearest first. Picking one opens the camera: the clock-in selfie also
    checks them in at that store, so their day starts there. The box says
    their day only counts once they clock in at a store.
  - A marketer can no longer clock in without picking one of their stores,
    so nobody starts the day from home.
  - A marketer with no stores sees **No stores are allocated to you yet**:
    message the office the stores they visit, with each store's Google Maps
    link, and clock in once they are added. The picker also reminds them to
    send the office the Google Maps link of any new store.
  - Whenever a clock-in, clock-out or store check-in is refused, a box
    explains why and what to do, step by step: no stores, no store picked,
    a store not on their list, notifications off, the selfie not usable, a
    place to name first, the phone's time wrong, or already recorded. Every
    box has **Not sure? Read the staff guide**.
  - The check-out reminder now comes 20 minutes after check-in (was 25).
  - Merchandisers clock in as before.
- **The impact:** each marketer's day starts with a store check-in, and
  staff are told exactly what to do when something does not work.
- **What you need to do:** run `supabase/migrations/0101_start_day_at_a_store.sql`
  in the Supabase SQL editor (after 0099 and 0100), then redeploy.
  **Before you run it, allocate every marketer their stores** (Outlets,
  **Allocate staff**), or they will be asked to send you their stores and
  cannot clock in until you do.

### Working hours belong to the person, not the store
- **What was done:** clock-in and clock-out times used to be set on each
  store. They are now set on each person: on **Staff**, **Add staff** and
  **Edit details** have **Clock in by** and **Clock out from**. A marketer due
  at 09:00 is late after 09:00 wherever their first store is; every store
  visit after that is recorded with its own check-in and check-out time, as
  before. Stores no longer have times (the form, the store cards and the
  bulk import). When you run the update, everyone keeps their home store's
  current times, so nothing changes until you change it. Staff see their
  hours on Home and on **Account**, and cannot change them. Ask Xtend can set
  them too: "set all marketers to 09:00–17:00".
- **The impact:** lateness, the 5-minute reminders, the clock-out reminders,
  the no-show alerts and every attendance report now use each person's own
  hours, including marketers with no home store.
- **What you need to do:** run `supabase/migrations/0100_shift_times_per_person.sql`
  in the Supabase SQL editor (after 0099), then redeploy. Then set each
  marketer's hours on **Staff** (or ask Ask Xtend to set them for a group).

### No more blank "Application error" screen
- **What was done:** when a screen crashed, staff saw a white page saying
  "Application error: a client-side exception has occurred". The most
  common cause is a phone still holding the old version of Xtend after an
  update. Now:
  - before Xtend even opens, the phone checks for that and quietly reloads
    onto the new version by itself;
  - if a screen still fails, staff see what happened in plain words, with
    numbered steps and the right button: **No internet connection** (turn
    on data, then Try again), **Xtend has just been updated** (Load the new
    version), **Xtend had a problem on its side** (try again in a minute),
    or anything else (Load the new version, plus a short code like
    EKDZP7F to tell support). Loading the new version keeps work saved
    without signal, the sign-in and notifications;
  - every crash is written to the server log as "app screen crashed" with
    the same code, so the cause can be found from what the person reads out.
- **The impact:** no dead white screen; staff know what to do, and crashes
  can be traced and fixed.
- **What you need to do:** redeploy. When someone reports a code, search the
  server's logs in Dokploy for it (or send it to me).

### The app now guides staff through the day
- **What was done:**
  - **Your next step** on Home always says what to do now, with a button:
    clock in; then (marketers) check in at your first store; while in a
    store, "Check out of (store) before you leave"; then the next store,
    the report and clocking out.
  - **Marketers are asked to check in straight away**: right after clocking
    in, a box pops up: "You are clocked in. Now check in at a store", with
    **Check in here**, **Pick the store** or **Later, I am on my way**.
  - **Check-out reminders**: while a marketer is checked in at a store, the
    phone gets "Still at (store)? Check out of (store) before you leave" every
    25 minutes, until they check out (at most 16 times per visit).
  - **When something stops them**, such as location off, location not
    allowed for Xtend, a weak signal indoors, or the battery/location
    settings not finished, a box pops up with numbered steps for their phone
    (Android or iPhone) and a **Try again** button, instead of a one-line
    error.
- **The impact:** staff always know the next thing to do, and marketers
  forget fewer check-outs.
- **What you need to do:** run `supabase/migrations/0099_store_checkout_reminders.sql`
  in the Supabase SQL editor, then redeploy. The reminders are sent by the
  five-minute alerts job, so make sure it runs on the server.

### Clock-in no longer stuck on "Getting your location…" inside a shop
- **What was done:** the photo in your screenshot was not being rejected:
  the camera was still waiting for a location, so the button stayed grey,
  and the line under it ("…are rejected") made it look like a refusal.
  Inside the phone app, Xtend asked only the GPS, which often cannot lock on
  inside a shop or mall, and waited up to 25 seconds each time. Now it waits
  at most 6 seconds for the GPS, then uses the phone's quick network
  location (Wi-Fi and mobile network) instead. While it waits, the camera
  says "Finding your location. The button turns on as soon as it is found",
  and after 10 seconds tells them to move near the door or a window. The
  line under the camera now reads "Take the photo live here. Photos from
  your gallery, a screen or a printed photo are not accepted." The Android
  app also asks the GPS and the network location at the same time.
- **The impact:** clock-in inside stores is much quicker and no longer looks
  like the photo is refused. The location must still be accurate to 100 m.
- **What you need to do:** redeploy (the website part reaches the phones by
  itself). Install the new Android app build from this push for the
  GPS-and-network change inside the app.

### Checked: your secret keys cannot be seen in a browser
- **What was done:** checked that nobody can find your Supabase secret key
  (`sb_secret_…`) or any other secret key (Google, Anthropic, push, cron,
  Redis, Turnstile) by opening the browser's developer tools on Xtend. Fake
  marked keys were built into a test copy of the site and nothing a browser
  downloads contained them; the code, the repository (all history) and the
  phone app builds hold no key either. The only keys a browser sees are the
  ones meant to be public: the Supabase publishable (anon) key and the
  browser Google Maps key. Two new checks now run with every change so this
  stays true.
- **The impact:** none visible; it protects the database's master key.
- **What you need to do:** nothing. Two good habits: keep the browser Google
  Maps key (`NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY`) restricted to your
  website in Google Cloud, and if a secret key was ever pasted into a chat,
  email or screenshot, create a new one in Supabase (Project Settings → API
  Keys) and replace it on the server.

### Clock-in: camera opens at once, slow phones find location sooner, selfie lens always starts on the front
- **What was done:** the clock-in used to find the location first and only
  then open the camera, so the waits added up. Now the camera opens the
  moment someone taps Clock in, while the phone finds its location at the
  same time; the shutter stays greyed out and says "Getting your
  location..." until the location is in. The place name is looked up while
  they frame the photo instead of before it. If a phone has found nothing
  after 4 seconds (entry-level phones such as the Tecno Pop 20, or anyone
  indoors), it also listens to the phone's network location, which is quick.
  The camera now always opens on the front (selfie) lens, even if the last
  person switched to the back one; the switch button is still there. The
  camera asks for a smaller picture, so it starts faster on cheap phones.
- **The impact:** clock-in and clock-out feel quicker, and phones that
  struggled to find GPS get a location sooner. A location still has to be
  within 100 m accuracy, as before.
- **What you need to do:** redeploy Xtend in Dokploy. No migration. Phone
  apps need a new build only if you want it inside the installed app; the
  web part updates on its own.

## 2026-11-21

### Delete test accounts and stores for good
- **What was done:** a store or account with records (clock-ins, visits,
  reports, counts) could not be deleted, only deactivated. Now, when you
  click **Delete** on **Staff** or under a store on **Outlets** and it has
  records, Xtend shows what they are (for example "12 clock-ins and
  clock-outs, 3 reports"), asks **"Are you sure you want to delete it?"** and
  asks you to type the name. When you type it and click **Yes, delete for
  good** (and enter your password if asked), the account or store is removed
  with all its records and photos. **Deactivate instead** is offered beside
  it. You cannot delete your own account or the last admin, and the audit log
  keeps a note of what was removed.
- **The impact:** test users and stores added by mistake no longer clutter
  Xtend. Use it only for those: a real person's history cannot be brought
  back once deleted.
- **What you need to do:** run `supabase/migrations/0098_delete_for_good.sql`
  in the Supabase SQL editor, then redeploy.

### Allocate staff from a store on Outlets
- **What was done:** every store on **Outlets** now has an **Allocate
  staff** button under it. Click it to see who works at that store, then
  search for a marketer or merchandiser by name (or tap **Merchandisers** or
  **Marketers**) and click **Allocate**. **Remove** takes someone off that
  store. Only that store changes: the person keeps their other stores. It is
  the same allocation as on **Store allocation**, just started from the
  store. Supervisors can do it for their own team. Each store's **Staff**
  figure now also counts people allocated there, not only those whose home
  store it is.
- **The impact:** you can staff a new store straight after adding it,
  without going to another page.
- **What you need to do:** run `supabase/migrations/0097_allocate_from_store.sql`
  in the Supabase SQL editor, then redeploy. (It works before you run it
  too, using the existing allocation; the migration makes it safe when two
  people allocate at once.)

### Find a store on the map from its address or a Google Maps link
- **What was done:** when you add or edit a store on **Outlets**, type the
  address and click **Find on map** (or press Enter). Xtend searches Google
  Maps, then OpenStreetMap, and fills in the latitude and longitude. When a
  few places match, it lists them and you pick the right one. There is also a
  new box, **Or paste a Google Maps link**: paste the store's link from
  Google Maps (the share link, the link in the address bar, or just the two
  numbers like 6.6019, 3.3516) and the position fills in at once. A **Check
  on Google Maps** link then shows where the pin landed.
- **The impact:** no more copying numbers by hand, and fewer stores pinned
  in the wrong place.
- **What you need to do:** redeploy. Google search works with the
  `GOOGLE_MAPS_API_KEY` you already have ("Places API (New)" enabled) and
  counts towards the monthly lookup limit; without it, OpenStreetMap is
  used.

## 2026-11-20

### Every synced position is kept
- **What was done:** whenever a phone syncs its saved movement, the server
  now stores every position it sends, at any age and at any time of day.
  The previous change still threw some away: positions from before the
  clock-in, after the clock-out, or from a day whose clock-in had not
  reached Xtend yet. Those are now kept too. When a clock-in reaches Xtend
  after that day's positions, they are joined to it automatically, with
  their distance from the clock-in. Only a position dated in the future, a
  broken one, or a copy already stored is skipped.
- **The impact:** **Movement** shows everything the phone recorded, however
  late it is synced. Positions that arrive late never raise "left the
  store" alerts after the event.
- **What you need to do:** run `supabase/migrations/0096_every_synced_position_kept.sql`
  in the Supabase SQL editor, after 0095, then redeploy. No new app build.

### Movement saved with no signal is always kept
- **What was done:** when a phone has no signal, the Xtend app saves the
  person's positions and sends them when the signal returns. Until now
  Xtend threw away positions more than 24 hours old, and a phone that was
  offline long enough to need a fresh tracking code lost what it had saved
  at the next clock-in. Now every saved position is kept, however late it
  arrives, as long as it was taken during one of that person's shifts
  (between their clock-in and clock-out). The phone also keeps them until
  they are sent. They show on **Movement** at the time they were taken,
  marked as sent late, and do not raise "left the store" alerts after the
  event. Positions outside a shift are still ignored.
- **The impact:** a full route for days with poor network, even when the
  phone only reconnects days later.
- **What you need to do:** run `supabase/migrations/0095_offline_movement_always_kept.sql`
  in the Supabase SQL editor, then redeploy. No new app build is needed.

## 2026-11-19

### Marketers write their reports later, for the right day
- **What was done:** a marketer can now write their reports after clocking
  out: in the evening, or the next morning before clocking in. They log in
  again (clocking out signs them out, but logging back in is allowed, and
  the message after clocking out now says so). **Report** first asks
  **Which day is this report for?**: **Today**, **Yesterday**, the other
  days of the past week when they visited stores (each showing how many
  stores and how many reports already written), or **Another day** with a
  date picker, up to 7 days back. Then, as before, **the whole day** or one
  of the stores they checked in at **that day**, so 15 stores visited
  yesterday can each get their own report this morning. The report is filed
  on that day: on their record, in Marketer reports and on their day page.
  Reports, photos and documents can be changed for 7 days. A future date,
  a date more than 7 days back, or a past day they did not work is refused
  in plain words. The staff guide and the staff video were updated.
- **The impact:** no more rushed reports, and no reports landing on the
  wrong day.
- **What you need to do:** run `supabase/migrations/0094_reports_for_recent_days.sql`
  in the Supabase SQL editor, then redeploy. Until it is run, reports for
  today still work, and a report for another day says the update is needed.

### The attendance report, redesigned with charts
- **What was done:** the PDF of the attendance report (**Export → Download
  day by day → PDF**) is now a designed report:
  - **Top:** the Xpel Beauty logo, the date (or dates) and what the report
    covers.
  - **Eight figure tiles:** came in, on time, late, absent, clocked in and
    out, still on shift, away from store, usual clock-in time, each with a
    small bar.
  - **Charts:** a ring of how the day went (on time, late, away from
    store, absent, leave or day off); a bar chart of when people clocked
    in, in half-hour slots, with the late ones in a lighter orange (over
    several days: each day's turnout); and a **By store** chart of who came
    in at each store.
  - **The summary** of the day in a shaded box, then **Who needs
    attention**: a card per list (did not clock in, late, away from their
    store, network trouble, clocked in by the office, did not clock out,
    still on shift) with a coloured count. Over several days each person is
    listed once, with their days ("Ada Obi · 2 days: Fri 13 Nov (24 min
    late), Wed 18 Nov (24 min late)").
  - **The table:** everyone, clocked in first, with a coloured label (On
    time, Late, Away from store, Absent, Day off, On leave), times, hours,
    distance, notes and a **Map** link. Page numbers on every page.
  - Excel, Word and CSV keep the table layout, with the same written
    account at the top.
- **The impact:** a report you can send to management as it is.
- **What you need to do:** redeploy the latest code. No migration.

### Attendance report: the Xpel logo, a written account of the day, and no doubled rows
- **What was done:**
  - The attendance report (**Export → Download day by day**) now carries
    the **Xpel Beauty logo** and opens with a **written account of the
    day**: how many came, were on time, late or absent, who clocked in and
    out and who is still on shift, then named lists: **Did not clock in**,
    **Late** (and by how much), **Clocked in away from their store** (how
    far, and where), **Network trouble** (their clock-in reached Xtend late
    because the phone had no signal), **Clocked in by the office** (with the
    reason), **Did not clock out** and **Still on shift**. For several
    days, a "Worth a look" list follows. The table follows, people who
    clocked in first.
  - **Rows appearing twice: fixed.** The other download, "Every clock-in
    and out", listed each person twice a day (one row for the clock-in, one
    for the clock-out). It is now **Clock-ins and outs with photos (one row
    a day)**: one row per person per day, clock-in and clock-out side by
    side, each with where, how far from the store, at the store or not, and
    its photo. It carries the logo too.
  - **Clocked in and out**: the **Show:** button and the list choice for
    the people who clocked in and also clocked out that day are now called
    "Clocked in and out", for a report of only full days.
- **The impact:** a report you can send as it is: branded, with the story
  of the day on top, and each person once.
- **What you need to do:** redeploy the latest code. No migration.

### Attendance reports: merchandisers or marketers
- **What was done:** on **Attendance**, a **Role:** row of buttons, All ·
  Merchandisers · Marketers, under the **Show:** buttons. The **Role** list in
  the filters now always shows (it used to hide when only one role was in
  use) and always offers Merchandiser and Marketer, plus any roles you
  added. Combine them: for example **Marketers** + **Clocked in**, then
  **Export**, gives a report of only the marketers who clocked in. The same
  Role list is on **Analytics**.
- **The impact:** separate reports for merchandisers and marketers in two
  taps.
- **What you need to do:** redeploy the latest code. No migration.

### Attendance reports: pick who, and clocked-in staff first
- **What was done:** on **Attendance**, under the filters, a new row of
  buttons, **Show:** Everyone · Clocked in · Clocked out · Still on shift ·
  Absent. Tap one, then **Export** (Excel, PDF, Word or CSV): the report has
  exactly those people, with their status. The same choices are in the
  **Show days** list, now worded plainly ("Clocked in (everyone who came)",
  "Clocked out", "Still on shift (not clocked out yet)"). The downloaded
  report now lists each day like the page: everyone who clocked in first
  (latest clock-in at the top), then those absent, then days off and leave.
- **The impact:** a report of only the people who clocked in (or only the
  absent) in two taps, and in the full report the people who worked are at
  the top.
- **What you need to do:** redeploy the latest code. No migration.

## 2026-11-18

### The staff video now talks them through it
- **What was done:** the staff video guide has a voice-over: a clear,
  friendly voice reads each step in plain words while the screen shows
  where to tap. Each step stays on screen until it has been said, so the
  video is now 5 minutes 38 seconds (8 MB). The captions stay, so it still
  works with the sound off. The voice is made on our own computer, not by
  an outside service.
- **The impact:** staff who find reading hard can just listen and follow.
- **What you need to do:** redeploy the latest code. Send the new video to
  anyone who got the silent one (same link:
  www.withxtend.com/guide/xtend-staff-guide.mp4).

### A video guide for staff
- **What was done:** a 3 minute 49 second video, **Xtend step by step**,
  made for phones (upright, no sound needed, large captions). It walks
  through 10 steps with the app's own screens and a circle on each button
  to tap: get the app (and "App not installed"), sign in, allow location,
  camera and notifications, **finish setting up: location "Allow all the
  time" and battery "Unrestricted"** (and Auto-start on TECNO, Infinix and
  Xiaomi phones), the profile photo, clock in with a selfie, store check-in
  and check-out (marketers), the daily report, clock out, and what to do
  when something goes wrong. It opens the staff guide, on the website
  (`/guide`) and in the app (You → How to use Xtend), with a button per
  step that jumps to it and **Download the video to share**, for example on
  WhatsApp. Like the written guide, it says what to switch on, never why.
- **The impact:** staff can watch exactly where to tap instead of reading,
  and supervisors can send the video to new staff before their first day.
- **What you need to do:** redeploy the latest code. The video is at
  www.withxtend.com/guide/xtend-staff-guide.mp4 once deployed; share that
  link, or download it from the guide and send the file.

### Fix today's record: type what to do, and clearer choices
- **What was done:** on a person's day (Attendance → tap their name),
  **Fix today's record** now starts with a box, **Tell Xtend what to do**.
  Type it in your own words, for example "Clock Ada in at 8:05, phone would
  not open", "Clock out at 5pm, phone died", "Undo the clock-out, tapped by
  mistake", "Check in at Spar Lekki, GPS would not lock" or "Ask them to
  clock in again with a clear selfie", and press **Read it**. Xtend shows
  exactly what it will do (who, store, time, the reason they will see);
  press **Do it** and it is done. Tap an example to fill the box. Under it,
  the choices are now four clear groups: **Clock-in**, **Clock-out**,
  **Store check-in** and **Store check-out** (the last two for marketers).
  Every choice is always listed; one that cannot be used yet is greyed with
  the reason ("Not clocked in yet", "Not checked in at a store now").
  "Ask them to check in or out again" now lets you pick the store visit.
- **The impact:** fixing someone's day is quicker, and you can see every
  option, not only the ones that fit right now.
- **What you need to do:** redeploy the latest code. No migration.

### Migration 0093 run
- **What was done:** you ran `0093_reset_clock_out.sql` in Supabase; it is
  ticked off the "Waiting on you" list.
- **The impact:** **Undo … clock-out (back on shift)** works once the latest
  code is deployed.
- **What you need to do:** redeploy in Dokploy if you have not since PR #88.

### Undo a clock-out made by mistake
- **What was done:** when someone taps Clock out by mistake (or too early)
  and is still working, an admin, HR or their supervisor can now put them
  back on shift. On **Attendance**, tap their name, and under **Fix today's
  record** press **Undo <name>'s clock-out (back on shift)** with a reason.
  Their clock-out comes off, they are on shift again (the app shows Clock
  out again and their day carries on as normal), and they get a
  notification: "You are back on shift … Clock out again at the end of
  your shift." The old clock-out is kept in the record and the audit log.
  Ask Xtend can do it too ("Ada clocked out by mistake, put her back on
  shift"). The other choices are still there: clock them in or out
  yourself, or ask them to clock in or out again.
- **The impact:** a mistaken clock-out no longer ends someone's day: they
  show as on shift, and are reminded to clock out at the end.
- **What you need to do:** redeploy the latest code. (Migration 0093 is
  done: you ran it on 2026-11-18.)

### Attendance: who clocked in comes first
- **What was done:** in the Attendance day-by-day list, each day now shows
  everyone who clocked in first, with the latest clock-in at the top, then
  the people who did not clock in, then days off and leave. Days are still
  newest first. Tapping a column heading (Name, In, Late…) still sorts the
  list another way.
- **The impact:** no more hunting through the list to see who has and has
  not clocked in today.
- **What you need to do:** redeploy the latest code. No migration.

## 2026-11-17

### Nine more pages in the new look
- **What was done:** Marketer reports, Support, Messages, X Metrics,
  Integrity, Check an excuse, Notifications, Ask Xtend and the Admin guide
  now match the Attendance page: a clear title, figure cards with coloured
  icons and bars, headings with icons and tidy cards. New figures:
  **Marketer reports** shows store visits, stores reached, time in stores
  and reports filed (and who visited stores but filed nothing);
  **Messages** shows people, conversations, unread and people with no
  conversation yet; **Check an excuse** shows checks kept, how many fitted
  the evidence and how many were not true or doubtful. **Support**,
  **Integrity** and **Notifications** have the same figures as before in
  the new cards (tap "Needs a reply", "High, not reviewed" or
  "Notifications off" to go straight to them). The X Metrics tabs are now
  a tidy switcher, and both guides open with a card of sections to jump to.
- **The impact:** the whole dashboard reads the same way. Nothing about
  what the pages do has changed.
- **What you need to do:** redeploy the latest code. No migration.

### Eight more dashboard pages in the new look, and the top bar fixed
- **What was done:** Overview, Alerts, Movement, Store visits, Leave,
  Schedules, Outlets and Places now look like the Attendance page: a clear
  title with the date, four figure cards with coloured icons and small
  bars (tap one to see the people or records behind it), headings with
  icons, a red-edged "Worth a look" card, and the long explanations folded
  under "How … works". New figures: **Leave** shows requests waiting, who
  is away today, approved and rejected; **Schedules** shows who works
  today, who is off and who is on leave; **Outlets** shows stores with no
  location yet and stores with nobody in them; **Places** shows names to
  check and stores waiting for their location. Store and leave cards were
  redesigned too. **Top bar:** your name and role at the top are now a
  button that opens your account (two-step sign-in, fingerprint and
  passkeys, change password, sign out); on a phone it is the round button
  with your initials. **Add staff** now always opens the new-staff form and
  jumps to it, even when you are already on the Staff page. Tapping
  **Admin** under "View as" takes you back to the Overview.
- **The impact:** every page reads the same way, and what needs you stands
  out. The two top-bar buttons now do something when tapped.
- **What you need to do:** redeploy the latest code. No migration.

### The side menu, tidier and quicker to use
- **What was done:** the dashboard's side menu has a **Find a page** box at
  the top: type "stock", "leave" or "visits" and only those pages show.
  Each group (Attendance, Stock, Checks, People, Setup) now folds away with
  a tap; the group of the page you are on opens by itself, and the menu
  remembers which groups you opened. The page you are on stands out in
  orange. **Alerts** shows how many alerts are open and **Integrity** how
  many flags are waiting, with a red dot on a folded group that has some.
  At the bottom, one card with your name opens Two-step sign-in,
  Fingerprint and passkeys, Change password and Sign out. On a phone, the
  menu has the same search box and counts.
- **The impact:** a shorter, calmer menu where the things that need you
  stand out. Nothing else changes.
- **What you need to do:** redeploy the latest code. No migration.

### The Attendance page, tidied up and modernised
- **What was done:** the Attendance page has a cleaner layout. The date and
  number of people sit in the header; the filters are in one card, with the
  long explanation folded under **How attendance is counted**. The figures
  are four large cards (Came in, Absent, Late, Off site) with an icon and a
  bar showing the share, plus a strip with On time, Usual clock-in, Hours on
  shift and No clock-out. **Not clocked in today** and **Late today** show
  initials, a count and round **Call** and **Movement** buttons. **Worth a
  look** is a tidy card instead of a red block. The calendar and the day by
  day table have clear section titles.
- **Also fixed:** every table in the dashboard was losing its cell spacing
  and its column headings were not lined up with the columns. They now
  line up, on every page with a table.
- **The impact:** easier to read at a glance, on a computer and on a phone.
  Nothing changes in what is counted.
- **What you need to do:** redeploy the latest code. No migration.

### A person's day, redesigned, with every photo and a way to flag one (migration 0092)
- **What was done:** tap a name on **Attendance** to open their whole day on
  one page: their photo, role, store, team and a **Call** button, arrows for
  the day before and after, the main figures, **Photos of the day** (every
  clock-in, clock-out, store check-in and check-out photo, large, with the
  time, store, where they were, how far from the store and a map link), the
  day in order, their reports and the flags of the day. Under each photo,
  admins and the person's own supervisor can **Flag this photo** (not the
  right person, not taken at the store, a photo of a photo or a screen,
  face not clear, or something else with a note).
- **The impact:** you can check every photo by location in one place. A
  flagged photo gets a red border and goes to **Integrity** with the other
  flags, where it can be looked at; it can be changed or removed. The
  person is never told. Every flag is in the audit log.
- **What you need to do:** run `0092_photo_flags.sql` (after 0091, in the
  list above) and redeploy.

### Store check-ins and check-outs with both photos (migration 0091)
- **What was done:** marketers now take a selfie when they check out of a
  store, as when they check in. **Attendance** rows say how many stores
  were visited and open to every check-in and check-out with the times,
  how long they stayed, how far from the store and both photos. **Store
  visits** shows the check-out photo too.
- **The impact:** you can see where marketers were both when they arrived
  and when they left each store. Photos are deleted after 14 days like the
  others. Until 0091 is run, check-outs still work, just without the photo.
- **What you need to do:** run `0091_visit_checkout_photo.sql` and redeploy.
  No new app build (it is part of the website).

### Ask Xtend can fix someone's clock-in, clock-out or store visit
- **What was done:** you can now tell **Ask Xtend** things like "clock Ada
  in at Ikeja Mall at 8:05, her phone would not open", "clock Bala out, he
  left at 6" or "ask Kemi to clock in again". It shows a card saying exactly
  what it will do (who, which store, what time, your reason). Nothing
  happens until you press the button.
- **The impact:** the same as **Fix today's record** on the person's day,
  without opening the page. The same rules apply: today only, merchandisers
  and marketers only, a supervisor only for their own team, and a reason
  every time. The person is told, it is marked **By the office**, and it is
  recorded in the audit log.
- **What you need to do:** nothing new. It needs 0090 (in the list above)
  and the latest code deployed.

### Fixing the record of someone who never clocked in
- **What was done:** on **Attendance**, the names under **Not clocked in
  today** can now be tapped, and so can the names under **Attendance
  follow-up** on the Overview. Each opens that person's day, where **Fix
  today's record** is.
- **The impact:** when the app would not let someone clock in at all, the
  office can now reach them and clock them in. Before, only people who
  already had a clock-in today had a name to tap.
- **What you need to do:** nothing new. It needs 0090 (in the list above)
  and the latest code deployed.

### The office can fix a clock-in, clock-out or store visit (migration 0090)
- **What was done:** on **Attendance → a person's day**, a new **Fix
  today's record** panel lets an admin, HR (for field staff) or the
  person's own supervisor:
  - **record it for them**: clock in or clock out at one of their stores,
    at a time today they give (never in the future), or check a marketer
    in or out of a store. It is recorded at the store, with no selfie, and
    marked **By the office** with who did it and why;
  - **ask them to do it again**: clock in again, clock out again, check in
    again or check out again. Their Home shows "The office asked you to
    clock in again" with the reason, and their next capture replaces the
    old one.
  A reason is always required. The person gets a notification each time.
- **Impact:** when a phone fails (no GPS, a broken camera, no data) staff
  are no longer marked absent, and a wrong capture can be fixed the same
  day. Nothing is lost: the old record is kept word for word under
  **Corrections today** and in the audit log, and a replaced clock-in keeps
  the day's movement trail. Only the phone checks are skipped for an office
  entry; lateness still counts from the time given. Today only; past days
  cannot be changed.
- **What you need to do:** deploy, then run 0090.

### "Try again" in the app no longer opens Chrome on localhost
- **What was done:** when Xtend sent a person to the login page (after
  clocking out, at the start of a new day, or when the app reopened with an
  old login, often right after **Try again** on the "No connection" page),
  the server named the address itself. Behind your server's proxy it could
  only see its own name, `localhost:3000`, so the app opened Chrome on
  "localhost refused to connect". Now the server names no address at all:
  the phone moves to the login page on the address it is already on. The
  server's own idea of the site's address also no longer settles for
  localhost when the browser reports the real one. A new setting `SITE_URL`
  pins it for good.
- **Impact:** after clock-out, at a new day and after **Try again**, staff
  land on the Xtend login page inside the app, never in Chrome. The phone's
  background tracking address and passkeys can no longer pick up localhost.
  (The app's own "No connection" page was already fixed on 10 November; a
  phone with an app installed before then still has the old button.)
- **What you need to do:** deploy. In Dokploy, add the environment
  variable `SITE_URL=https://www.withxtend.com` and redeploy (no rebuild
  needed). Anyone whose app was installed before 10 November should
  install the latest one from www.withxtend.com/download.

### Sign in with a fingerprint, face or passkey (migration 0089)
- **What was done:**
  - **In the Android and iPhone apps:** after signing in with the password,
    Xtend offers "Sign in faster next time?". With **Use my fingerprint**,
    the login screen then shows **Sign in with fingerprint**: touch the
    sensor (or look at the phone) and you are in.
  - **In a browser (phone or computer):** the login page has **Sign in with
    a passkey**, which uses the device's own fingerprint, face or screen
    lock. A passkey is added once, from the offer after signing in, from
    **You → Security** (staff) or from **Fingerprint and passkeys** in the
    office menu.
  - Everyone sees their fingerprint and passkey sign-ins in the same place,
    with when each was last used, and can remove any of them.
- **Impact:** staff, who sign in every day, no longer type their password
  each morning. Fingerprints and faces never leave the phone; Xtend only
  keeps a key that is useless on its own. The password always still works.
  All the usual rules still apply: the daily sign-in, office time limits,
  app-only accounts, the 5-wrong-tries pause, new-device alerts, and admins
  and HR still enter their 6-digit code. A password reset by the office, a
  deactivation, or the person changing their own password switches off all
  their fingerprint and passkey sign-ins at once (useful when a phone is
  lost). Every sign-in shows in the Activity log with how it was done.
- **What you need to do:** deploy, run 0089, and publish the new app build
  (the fingerprint part is inside the app). Then try it on one Android phone
  and one iPhone before telling everyone. Passkeys only work on the address
  they were made on (www.withxtend.com).

### A report for one store, or for the whole day (migration 0088)
- **What was done:** when a marketer taps **Report**, Xtend first asks
  "What is this report for?": **The whole day**, or one of the stores they
  checked in at today. Each choice shows **Filed · edit** or **Not yet**.
  They can write one report for each store and one for the whole day. A
  store report shows just that store's visit above the form; the whole-day
  report shows all of today's visits. Photos and documents go on the report
  they were added to.
- **Impact:** the office can see what happened at each store, not only a
  summary of the day. In **Marketer reports** (PDF, Word, Excel) and in the
  Attendance overview of a person's day, every report is listed with what it
  is for ("Report for Shoprite Ikeja · filed at 16:30"). Any report filed
  today, store or whole day, counts as "report filed". Reports filed before
  this change are whole-day reports. Until 0088 is run, the app keeps
  working the old way (one report a day, no choice).
- **What you need to do:** deploy, then run 0088.

### Clocking in at your store checks you in (migration 0087)
- **What was done:** when a marketer clocks in standing inside one of their
  own stores, Xtend checks them in at that store at the same moment, using
  the clock-in selfie. The clock-in message adds "You are also checked in at
  [store]: check out of it before you leave for the next store."
- **Impact:** marketers who start the day at their first store no longer
  take a second selfie or press Check in. It is not done for a store that is
  not theirs, a weak location (worse than 100 m), a clock-in sent more than
  30 minutes late, or when a check-in is already open. If anything goes
  wrong, the clock-in still stands and they check in by hand as before. In
  Store visits, that visit has no photo of its own (the selfie is on the
  clock-in in Attendance).
- **What you need to do:** deploy, then run 0087.

### A forgotten store check-in no longer blocks the next one (migration 0086)
- **What was done:** a marketer who never checked out of a store on an
  earlier day was told "You are already checked in to a store" while the
  button still said Check in and Home showed nothing open. Home now shows a
  check-in left open from any day with its **Check out** button. A refused
  check-in names the store and switches the button to Check out. A new
  check-in also closes the person's own forgotten check-ins from earlier
  days (they show as "abandoned" in Store visits).
- **Impact:** nobody can get stuck unable to check in. Running 0086 also
  frees anyone stuck right now.
- **What you need to do:** deploy, then run 0086.

## 2026-11-13 to 2026-11-11

- **Shop search on Store allocation; stock count switches on Stock count.**
  Allocating stores to a person is quicker with many shops.
- **"Use the Xtend app" page no longer shows inside the app** for app-only
  accounts.
- **Battery step for TECNO, Infinix and itel phones:** an "I turned it off,
  continue" button where the phone cannot report the setting, and the app
  asks the phone directly. Staff on those phones are no longer stuck at the
  battery step. Needs a new app build.
- **Background movement reaches the server:** the phone was given a
  `localhost` address behind the new server, so no background movement was
  delivered. Fixed.
- **Authenticator shows "Xtend"** instead of the server address.
- **Android:** the bottom menu sits above the phone's own buttons; a splash
  screen covers the gap while the app loads. Needs a new app build.
- **Faster location fix** (stops sooner, same 100 m limit) and faster
  camera start; sign-out no longer lands on `localhost`.
- **Attendance:** click a staff name for a one-page overview of their day.
- **Movement saved with no signal is kept after the clock-out (0085).**
  Before, an offline day's trail could be lost entirely.

## 2026-11-10

### Zero trust (migration 0080)
- **What was done:**
  - **Two-step sign-in:** admins and HR enter a 6-digit code from an
    authenticator app after their password. Supervisors can turn it on;
    field staff never see it.
  - **Office sign-in limits:** an office sign-in lasts at most 12 hours and
    ends after an hour of inactivity.
  - **Password again for risky actions:** changing a role or email,
    deleting an account, a new password or deactivation for an office
    account, resetting two-step sign-in, the login sheet and the CSV import
    ask for the password if it was not given in the last 10 minutes.
  - **Origin check:** changes sent from other websites are refused.
  - **New-device alerts:** the person and every admin are told when an
    office account signs in on a new phone or computer.
- **Impact:** a stolen password alone no longer gives admin or HR power,
  even if someone bypassed the app. A computer left open at the office stops
  being usable after an hour. If an admin loses their phone, another admin
  presses **Reset two-step sign-in** on Staff.
- **What you need to do:** deploy first, then run 0080 (it is in the
  re-apply file), and allow TOTP in Supabase. Never run 0080 before the code
  is live: admins would lose their power. If no admin can sign in, run
  `update public.system_settings set mfa_roles = '{hr}';`, sign in, reset,
  then set it back to `'{admin,hr}'`.

### Field app and phone apps
- **Marketers must clock in before a store check-in**, and a check-in or
  check-out is only shown as done once the database has it. No more "looks
  absent all day" or false "checked in".
- **A clock in or out is only called done once the database has it.**
- **Admins can require the phone app instead of the website (0084)**, per
  person or for all field staff.
- **Supervisors, HR and admins can open photos** and review ones the
  automatic check could not check (0083).
- **The phone app must be allowed to run in the background** (location
  "Allow all the time", battery saving off) before a clock in or out, with
  plain steps to fix each setting. Movement is then recorded all shift.
- **Resets keep learned places (0081); everyone is told about a new app
  version (0082).**
- **Downloads work in the Android app** (login sheet, exports, documents,
  attachments).
- **Place names:** Google first again (shop names matter), and every event
  saves its place, so the next one there needs no map lookup.
- **Location required for store visits too**, like clock in and out.
- **Push fixed:** a mistyped `VAPID_SUBJECT` had stopped every push and the
  alerts job; it is now tolerated.
- **Live address is www.withxtend.com** for the apps and jobs. Needs a new
  app build.
- **Install help:** what to do when Android says "App not installed",
  and the "No connection" page's Try again now goes back to the site.

## 2026-11-08

### Several app containers and Redis
- **What was done:** Xtend can run as two or more copies behind the
  server's load balancer, sharing one Redis for attempt limits and cached
  answers.
- **Impact:** more staff can use it at once and an update replaces copies
  one by one, so no downtime. Without Redis everything still works.
- **What you need to do:** nothing unless you want several copies
  (`deploy/DOCKER.md` §7).

## 2026-11-05 to 2026-11-03

- **Security fixes (0079):** a supervisor can no longer reset the password of
  someone promoted above them; message attachments only open for the people
  in the conversation; report photos can never be overwritten; per-person
  hourly limits on photo checks, place lookups, the support helper and Ask
  Xtend; plain-English errors that reveal nothing about the system.
- **Saving cost:** Ask Xtend and common lookups are cached, so fewer paid
  AI and map calls.
- **Sign-in lockout (0077):** five wrong passwords pause signing in **on the
  device guessing**, not the account, so nobody can lock a colleague out by
  knowing their phone number. Staff shows who is paused, with **Unlock**.
- **Ready for Dokploy or Coolify (0078)** with a security pass; quieter
  response headers that do not advertise what Xtend is built with; bots and
  search engines blocked.
- **"A new version is ready" no longer comes back after Update** on the new
  server.

## 2026-10-28 to 2026-10-27

- **HR role and Messages (0071 to 0073):** HR handles people and
  attendance; each field worker has one conversation with their supervisor,
  with pictures and PDFs (0075) and the supervisor's name and photo (0076).
- **Office stock counts and supplies through Ask Xtend (0074):** type it or
  attach the sheet or invoice.
- **Follow live (0070):** follow one person moving on the map.
- **Ask Xtend can set work schedules.**
- **Location required to clock in or out**, including when the phone's GPS
  itself is off.

## 2026-10-23 to 2026-10-19

- **Test mode and reset (0066):** records from the trial can be cleared
  safely before going live.
- **View as:** an admin can try the app as a merchandiser or marketer.
- **Documents on the daily report and the stock count sheet on the You page
  (0064, 0065); report photos and documents survive a bad connection, files
  kept 14 days (0067).**
- **X Metrics can be switched off in parts (0063); Activity log (0062).**
- **iPhone app through TestFlight; Hostinger server deployment.**
- **Redesigned office overview, Movement map held to Nigeria, profile
  photos on the live map, larger tap targets and readability fixes.**

## 2026-10-16 to 2026-10-12

- **Work schedules and leave (0059); marketers limited to their stores and
  the Marketer reports page (0060); clock-out reminders (0061).**
- **The 5-minute alerts job moved to GitHub** (Vercel's plan refused it).
- **Updates banner and What's new (0057); live field dashboard (0056,
  0058); load test for 5,000 staff; admins can delete a staff account or an
  outlet; speed fixes.**
- **The rebuild pack** (`docs/rebuild/`) and the build guide, supervisor
  guide and admin guide.

## 2026-10-08 and earlier

- **2026-10-08 (0045 to 0055):** place naming, GPS from several readings, X
  Metrics dashboard, supplies, Ask Xtend proposing actions, Movement over
  several days, Audit log with location and device, location all shift with
  the app closed, advanced Attendance, Analytics, Alerts and Integrity.
- **2026-10-07 (0039 to 0044):** field rules, Xpel count sheet, staff login
  sheet, custom roles, X Metrics and its scoring.
- **2026-10-06 (0035 to 0038):** guides, onboarding, profile photos, paper
  count sheets, supervisor alerts, push hardening.
- **2026-10-05 (0030 to 0033):** VPN checks, support messages, Android and
  iPhone apps, download page.
- **2026-09-25 (0022 to 0029, 0034):** integrity flags, photo checks,
  learned places, excuse evidence, notifications required, movement trail,
  offline positions.
- **2026-09-24 (0019 to 0021):** Ask Xtend, store counts and count requests.
- **2026-09-10 to 11 (0009 to 0018):** live locations, store visits,
  allocation, photo retention, supervisors and teams.
- **2026-09-09 (0001 to 0008):** first build: clock in and out, dashboard,
  marketer role, push, no-show alerts, place names.
