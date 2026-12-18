<p align="center"><img src="../web/public/icon.svg" width="56" alt="Awdah logo"></p>

<h1 align="center">Privacy, UAE law and security</h1>

<p align="center"><a href="../README.md">Awdah | عودة</a></p>

<img src="sadu-band.svg" width="100%" alt="">

This shows how Awdah was designed around UAE rules. It is not legal advice, and no lawyer has reviewed it yet.

## UAE rules and what the app does

| Rule | In the app |
| --- | --- |
| **Personal data**: Federal Decree-Law 45 of 2021. Consent must be clear, and people can see, correct, stop or erase | Separate unticked boxes for storing data, servers outside the UAE, and messages. The card page shows the data, stops messages and deletes everything. The consent version and date are stored |
| **Marketing**: Cabinet Resolutions 56 and 57 of 2024 cover marketing calls: 9 am to 6 pm, prior approval, no calls after a refusal. Whether they cover WhatsApp is unclear, so we follow the spirit | Messages only to people who agreed, at most once every 14 days. Each names the sender and links to the stop switch. Sellers without a licence number cannot send reminders or offers. Nothing is sent automatically |
| **Online trade**: Federal Decree-Law 14 of 2023. Online sellers need a licence, a dated invoice and clear terms | Sellers confirm they hold the licences and permits they need. Licence number and return policy are on the shop page. The team lists a shop only with a licence number. Each order has a dated record |
| **Consumer protection**: Federal Law 15 of 2020. Clear prices, Arabic information | Prices in dirhams. The app is in Arabic, and sellers are asked to write in Arabic |

## Before a public launch

- Ask a UAE lawyer to review this page, the consent texts and the seller terms.
- Ask ADDED which licence a home producer needs, and whether food sellers need more permits.
- Ask TDRA whether WhatsApp reminders need approval.
- Check each licence number against the official register. The app only stores it.
- Set `VITE_PRIVACY_CONTACT`, and have a fluent Arabic speaker check the texts.

## Data we keep

| Who | What | How long |
| --- | --- | --- |
| Visitor | Name, WhatsApp number, language, orders, feedback, choices | Until deleted, or 2 years without an order |
| Seller | Shop form, products, photos | Until the seller deletes the shop |
| Page visits | Totals only | With the shop or festival |

Who sees what: the seller sees their own customers. Our team sees results and feedback without names. A festival organiser sees totals for all stalls together, so a festival with only one or two stalls can reveal their sales.

Deleting a customer keeps the order amounts and the yes or no answer, without the name, number, note or comment. Render hosts the app and Supabase the database. Their own backups may keep deleted data for a short time.

## Security

- **Access:** private links with long random keys, which are kept out of the logs. A seller can replace a leaked link. The team page needs a password, with 5 tries per 15 minutes.
- **Traffic:** 600 requests a minute per address, lower limits for sign-ups and orders, and a size limit on every request.
- **Browser:** strict content rules, no outside scripts, no framing, HTTPS only.
- **Input:** every field is checked on the server, prices are calculated on the server, and downloads are safe to open in Excel.
- **Checks:** every change is tested on SQLite and Postgres.

Known limits: anyone with a private link can open it, so it must be kept safe. Traffic limits are counted per server, so running several servers needs a shared store.

## If data leaks

1. Replace the affected links and the team password. Pause the service if needed.
2. Find out whose data was seen, and when.
3. Tell the people affected and the UAE data regulator without delay.
4. Fix the cause and write down what happened.
