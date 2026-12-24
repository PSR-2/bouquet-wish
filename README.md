# 💐 Bouquet Wish

An interactive surprise for any special moment: birthdays, proposals, "Will you marry me?", anniversaries, New Year and more. A 3D bouquet of your choice (Lily, Rose, Sunflower or Daisy) blooms, bursts on double tap, and reveals a photo made entirely of your own words. Add a photo and a message, then share it with a single link.

The form shows rotating examples for different occasions. Type your own words and message.

**Live:** https://bouquet-wish.vercel.app/

## Features

- **Choose your bouquet:** Lily, Rose, Sunflower or Daisy, each with its own wrapper. The friend link keeps your choice.
- **3D bouquet:** flowers and stems grow from the centre and bloom, with a butterfly and sparkles. Double tap (or double click) to burst it.
- **Choose another bouquet:** switch flowers without filling in the details again.
- **Photo made of words:** the first photo is built from your wish words. Colour appears near your cursor or finger, with your wish message below.
- **DNA whirlpool morph:** scroll down and the letters pour through a double helix to form a second photo (GPU/WebGL). Scroll up to reverse it.
- **Secret letter:** a shaking "A message for you" envelope opens into your own written message.
- **Zoom:** double tap or pinch on the photo, then drag to move around.
- **Preview first:** check the surprise, go back to the form, then copy the friend link.
- **Friend link:** the recipient skips the form and can use "Replay the wish".
- **Auto cleanup:** a daily cron job deletes uploaded photos older than 5 days.
- **Low-RAM optimisation:** smooth on phones with 3 GB RAM or more.

## Tech Stack

- Vanilla JavaScript, HTML, CSS
- [Three.js](https://threejs.org/) for the 3D bouquet
- WebGL shaders and Canvas 2D for the word photos and morph
- [Vite](https://vite.dev/) for development and builds
- [Vercel](https://vercel.com/) Functions, Cron Jobs and Blob storage

## Folder Structure

```
birthday-wish/
├── api/
│   ├── cleanup.js      # Cron: deletes old photos
│   └── upload.js       # Issues Blob upload tokens
├── public/             # Static assets
├── src/                # Vite starter files (not used by index.html)
├── index.html          # Start form and base styles
├── main.js             # Bouquet, burst, butterfly, sparkles
├── story.js            # Word photos, scroll, zoom, letter, friend link
├── morph.js            # DNA whirlpool shader
├── flowers.js      # 3D flower types
├── picker.js       # Bouquet selection screen
├── again.js        # "Choose another bouquet" flow
├── vercel.json         # Cron schedule
├── vite.config.js
└── package.json
```

## Local Setup

Requirements: Node.js 20.19+ or 22.12+, and Git.

```bash
git clone https://github.com/PSR-2/bouquet-wish.git
cd bouquet-wish
npm install
npm run dev
```

`npm run dev` runs the front end only. The `api/` functions do not run under it, so "Copy friend link" cannot upload photos.

To run the functions locally, use the Vercel CLI with your own Vercel project:

```bash
npx vercel link
npx vercel env pull .env.local --environment=preview
npx vercel dev
```

Never commit `.env.local`.

## Deploy on Vercel

1. Fork or push this repository to GitHub.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Use the **Vite** preset (build command `npm run build`, output directory `dist`).
4. Under **Storage**, create a **public** Blob store and connect it to the project.
5. Under **Settings → Environment Variables**, check the variables below.
6. Redeploy so the new variables take effect.

| Variable | Environment | Purpose |
| --- | --- | --- |
| `BLOB_READ_WRITE_TOKEN` | Production, Preview | Blob access (added with the Blob store) |
| `BLOB_STORE_ID` | Production, Preview | Added with the Blob store |
| `BLOB_WEBHOOK_PUBLIC_KEY` | Production, Preview | Added with the Blob store |
| `CRON_SECRET` | Production | Add yourself: a long random string that protects `/api/cleanup` |

The cron job in `vercel.json` runs daily at 03:00 UTC.

> The cleanup job deletes **every** file older than 5 days in the connected Blob store. Use a store dedicated to this app.

## Privacy

- Photos are uploaded only when you create a friend link. The preview stays in your browser.
- Uploaded photos are stored at **public URLs**. Anyone who has the URL or the friend link can view them.
- Photos older than 5 days are deleted by the next daily cleanup run.
- The name, wish words and messages are part of the link itself. They are readable by anyone who has it and are not removed by the cleanup.
- Please do not upload sensitive photos or write private information.

## Known Limitations

- Photos in a friend link stop loading after they are deleted.
- Phones with 2 GB RAM may lag a little.
- Friend links can be long, because the text and photo addresses are inside them.
- The upload endpoint has no login or rate limit.
- Maximum upload size is 10 MB per photo (photos are resized to 1600 px before upload).

## Credit

Developed independently by **PUSHPDEEP SR** ([@PSR-2](https://github.com/PSR-2))