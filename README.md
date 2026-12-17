# Return | عودة

Visitors buy dates, honey or crafts at a stall in Al Dhafra, drive home, and the producer never hears from them again. Return keeps that link: the visitor scans a code at the stall and can order again from home.

Built by team CODEV - Alpha for the Tatweer Hackathon, Track 2.

## How it works

1. A producer opens a shop, adds products and prints a QR code.
2. A visitor scans it, leaves a name and WhatsApp number with consent, and gets a personal card.
3. Later, the visitor opens the card and orders. The order is saved and opens in WhatsApp, addressed to the producer.
4. The producer sees who is probably running out, and sends a reminder or offer to those who agreed.

The producer owns the customer list and can download it. There is no commission, and payment stays between buyer and seller.

At a festival, one code at the entrance opens every stall taking part, and the organiser sees how many visitors ordered again later.

## Features

| Visitor | Producer | Team |
| --- | --- | --- |
| Shop page with story, prices, licence and return policy | Orders: confirm, deliver, cancel | Approve or close shops |
| Reorder card, "same as last time", delivery date | Run-out reminders and offers on WhatsApp | Results per shop, without names |
| Reserve from the next harvest | Announces a harvest and sees how much is reserved | Open a festival and give the organiser a private results page |
| "Would you order again?" after delivery | Reads the answers | Download the answers without names |
| Order history | Adds customers with no signal, sent later | |
| Stop messages or delete all data in one tap | Products and visits with photos, printable QR poster | |

Arabic and English. It runs in the browser and can be installed on a phone.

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

Open http://localhost:8000. A demo shop with made-up data is ready: visitor page `/s/demo`, card `/c/demo-0`, producer page `/m/demo`, festival `/e/demo`, organiser page `/o/demo`.

Settings are listed in `server/.env.example`. API reference: `/api/docs`. To run the tests: `pip install -r requirements-dev.txt`, then `python -m pytest`.

## Put it online

1. Create a Postgres database, for example on Supabase, and copy its session pooler address.
2. On Render choose New, Blueprint, and pick this repository. `render.yaml` sets up the rest.

A free Render server sleeps when idle, so the first visit can take about a minute.

## Folders

```
server/app     API, rules, security
server/tests   API tests
web/src        Web app: pages, texts in locales/
docs           Privacy and law, comparison with similar services
```

## Read more

- [Privacy, UAE law and security](docs/PRIVACY-AND-LAW.md)
- [What already exists and how Return differs](docs/COMPARISON.md)

MIT licence.
