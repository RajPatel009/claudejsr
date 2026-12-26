# claudejsr

for the personal use for now

A website that shows what eating out will really cost: food, tax and travel together, checked against the money you have. It starts with Ponda and Farmagudi, Goa.

It works the moment you upload it, in **demo mode**: made-up places, and changes stay on one device. Connect a free database (step 2) when you want real sign-in and shared prices.

## 1. Put it online (about 10 minutes)

1. On GitHub, make a new public repository, for example `jsr`. Keep your old `working` site until you are happy with this one.
2. Unzip this folder. Upload everything **inside** it, so `index.html` is at the top level.
3. Open **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`, and save.
4. After a minute, open `https://YOUR-NAME.github.io/jsr/` on your phone.
5. Check three things that could not be tested for you: the street map, "Use my location", and reading a real bill photo.

## 2. Connect the shared database (about 30 minutes, free plan)

1. Make a **new, empty** project at supabase.com. Do not use a project that belongs to another app.
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, and press **Run** once.
3. Open **Authentication > Users > Add user**. Type your email and a strong password, and tick **Auto Confirm User**.
4. Make yourself admin: the last line of `schema.sql` shows the one line to run with your email.
5. Open **Project Settings > API Keys**. Copy the project URL and the **publishable** key into `js/config.js`. Never put the secret key in this folder.
6. Upload the changed `js/config.js`. Then open **Account > Admin sign-in** on your site.
7. For visitors, turn on **Google** under **Authentication > Sign In / Providers**. Supabase shows the steps and the callback address. Under **Authentication > URL Configuration**, set the Site URL to your GitHub Pages address.

Why Google and not email links: Supabase's built-in email only sends to your own team, so visitors would never get a link.

The free plan pauses a project that is hardly used for 7 days. Supabase emails you first, and you can resume it from the dashboard.

## 3. Before you show it to anyone

- [ ] **Admin > Backup > Delete all sample places.**
- [ ] **Admin > Fares:** check the taxi and bus fares, the bus routes and the last bus times. Ask at the Ponda bus stand: 9226582251.
- [ ] Stand at each starting point and check its location. They come from OpenStreetMap, not from a visit.
- [ ] Add 5 real places. Ask each owner first, and use the price on the menu in front of you.
- [ ] Ask each owner about tax: 5% or 18%, and is it already in the prices?
- [ ] Try it with 3 friends before you add more.

Every week: check the updates waiting in Admin, and save a full copy from **Admin > Backup**.

## What is inside

| File | What it does |
|---|---|
| `js/config.js` | Name, database address and map provider. The only code file you need to change. |
| `js/engine.js` | All the cost rules. Tests are in `tests/`; run `node --test tests/*.test.js`. |
| `js/data.js` | The made-up places and the starting points |
| `js/app.js`, `js/map.js`, `js/bill.js`, `js/admin.js` | The screens |
| `js/store.js` | Saves to the device in demo mode, or to Supabase |
| `supabase/schema.sql` | Database tables and security rules |

If you change files later, also change `jsr-1` to `jsr-2` in `sw.js`, so phones drop the old copy.

## Good to know

- **Distances are estimates:** a straight line × 1.3.
- **Alcohol is never in a total.** Sources disagree about the tax on it, so check with a bar before you add it.
- **Photo reading** works on clear printed text. Handwritten menus usually fail, so check every line.
- **Group budget** works by passing one phone around. It does not link several phones.
- **Library versions are fixed** in `js/config.js`, with a safety check on each file. To update one, change its version and its hash together.
- **Font:** Anek Latin by Ek Type, under the SIL Open Font License (`fonts/LICENSE.txt`).
- **Map:** OpenFreeMap © OpenMapTiles, data from OpenStreetMap. Keep this credit on the map.
