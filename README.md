<p align="center"><img src="web/public/icon.svg" width="96" alt="Awdah logo"></p>

<h1 align="center">Awdah | عودة</h1>

<p align="center">Take Al Dhafra home, and order it again.</p>

<p align="center"><strong>Live: <a href="https://awdah.onrender.com">awdah.onrender.com</a></strong></p>

<img src="docs/sadu-band.svg" width="100%" alt="">

![Awdah home page](docs/screenshots/home.png)

Visitors buy dates, honey or crafts at a stall in Al Dhafra, drive home, and the producer never hears from them again. Awdah keeps that link: the visitor scans a code at the stall and can order again from home.

Built by team CODEV - Alpha for the Tatweer Hackathon, Track 2.

**Contents:** [How it works](#how-it-works) · [Screenshots](#screenshots) · [Try the demo](#try-the-demo) · [How to use it](#how-to-use-it) · [Features](#features) · [Run it](#run-it) · [Put it online](#put-it-online) · [Privacy and security](#privacy-and-security) · [Licence](#licence)

## How it works

1. **Scan.** The visitor scans the producer's QR code and leaves a name and WhatsApp number, with consent.
2. **Keep.** They get a personal card in the browser. There is no app to install and no password.
3. **Order again.** They choose products on the card, and the order opens in WhatsApp, addressed to the producer.

The producer owns the customer list and can download it. There is no commission, and payment stays between buyer and seller.

## Screenshots

| Shop page | Visitor's card | Producer's customers | Arabic |
| :---: | :---: | :---: | :---: |
| ![Shop page](docs/screenshots/shop.png) | ![Visitor's card for ordering again](docs/screenshots/card.png) | ![Producer's customers and follow-up](docs/screenshots/customers.png) | ![Home page in Arabic](docs/screenshots/arabic.png) |

**Producer:** orders and results in one place.

![Producer's orders and results](docs/screenshots/producer.png)

**Festival organiser:** one code for every stall, and totals without customer names.

![Organiser's results page](docs/screenshots/organiser.png)

All names and numbers in these pictures are made up.

## Try the demo

Open these pages on the live site, or on your own copy after you [run the app](#run-it). The demo data is made up and resets itself.

The site runs on a free plan, so the first visit after a quiet spell can take about a minute to load.

| Page | Address |
| --- | --- |
| Shop, as a visitor sees it | [`/s/demo`](https://awdah.onrender.com/s/demo) |
| Visitor's card | [`/c/demo-0`](https://awdah.onrender.com/c/demo-0) |
| Producer's area | [`/m/demo`](https://awdah.onrender.com/m/demo) |
| Festival | [`/e/demo`](https://awdah.onrender.com/e/demo) |
| Organiser's results | [`/o/demo`](https://awdah.onrender.com/o/demo) |

## How to use it

**Producer**

1. On the home page choose "I am a producer: open a shop" and fill in the details. Keep your private link safe: it opens your shop.
2. Add products or visits with prices and photos.
3. Print the QR code and put it on the table or packaging.
4. Confirm orders, then mark them delivered.
5. Under Customers, see who is probably running out and send a reminder on WhatsApp.

A trade licence number is needed to send reminders and offers, and to appear on the home page.

**Visitor**

1. Scan the code and save your card.
2. Open the card any time, choose products and send the order on WhatsApp.
3. Stop messages or delete your data from the same card.

**Team**

1. Set `TEAM_PASSWORD` and open `/team`.
2. Approve shops so they appear on the home page.
3. Add a festival and send the organiser their private link.
4. Download results and feedback without names.

## Features

| Visitor | Producer | Team and organiser |
| --- | --- | --- |
| Reorder card with "same as last time" | Orders: confirm, deliver, cancel | Approve or close shops |
| Reserve from the next harvest | Announce a harvest, see how much is reserved | One QR code for a whole festival |
| "Would you order again?" after delivery | Run-out reminders and offers on WhatsApp | Repeat orders and income per festival |
| Order history | Add customers with no signal, sent later | Results and answers without names |
| Delete all data from the card | Printable QR poster, customer list download | |

Works on phones, tablets and computers, in Arabic and English.

## Run it

Needs Python 3.12 or newer and Node 22.

```
cd web
npm ci
npm run build

cd ../server
pip install -r requirements.txt
uvicorn app.main:app
```

Open http://localhost:8000. Settings are listed in `server/.env.example`, and the API reference is at `/api/docs`.

To run the tests, from `server`:

```
pip install -r requirements-dev.txt
python -m pytest
```

## Put it online

1. Create a Postgres database, for example on Supabase in Central EU (Frankfurt), and copy its session pooler address.
2. On Render choose New, Blueprint, and pick this repository. `render.yaml` sets up the rest, in Frankfurt next to the database.
3. Fill in the values Render asks for: database address, team password, site address and a contact email for the privacy notice.

A free Render server sleeps when idle, so the first visit can take about a minute.

## Privacy and security

- Nothing is saved without consent, and messages need a separate yes.
- At most one message every 14 days, with a way to stop in each one.
- Private links are random and hidden from logs. Requests per address are limited.
- Fonts and pictures are served by the app itself.

Details: [Privacy, UAE law and security](docs/PRIVACY-AND-LAW.md). See also [what already exists and how Awdah differs](docs/COMPARISON.md).

## Built with

React, TypeScript and Tailwind CSS for the web app. Python, FastAPI and Postgres for the server.

```
server/app     API, rules, security
server/tests   API tests
web/src        Web app: pages, drawings in art/, texts in locales/
docs           Privacy and law, comparison, screenshots
```

The design takes its colours from Liwa at dusk and its patterns from Al Sadu weaving. The logo joins two woven hooks: the producer and the visitor, each turning back to the other.

## Demo video and pitch deck

[docs/demo.mp4](docs/demo.mp4), under a minute.

[docs/pitch-deck.pdf](docs/pitch-deck.pdf), 8 slides.

## AI tools used

**Claude Code (Anthropic)** helped with the code, tests, design and documentation. The app itself uses no AI.

## Licence

[MIT](LICENSE), © 2026 CODEV - Alpha.

The fonts, El Messiri and IBM Plex Sans Arabic, are under the SIL Open Font License.
