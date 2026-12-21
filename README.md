# Dexbinder

A personal cert-lookup style app for ungraded Pokémon cards.

- `dexbinder-backend/` Django + Django REST Framework, SQLite
- `dexbinder-frontend/` React + Vite

- `docs/index.html` the Dex-Binder App (https://wmjaz.github.io/dex-binder-ecosystem/), a single page served by
  GitHub Pages: My Binder, My Dex, the Slab Label Maker, card prices (PriceCharting, TCGplayer and Cardmarket,
  via TCGdex), backups and a Trainer name. Everything is saved only in the browser (localStorage), no server.
  It is built from `dexbinder-frontend/src/label-maker/`, so do not edit it by hand:
  `npm run dev:labels` to work on it, `npm run build:labels` to rebuild it
- `docs/sw.js`, `docs/manifest.webmanifest` and the icons make it work offline and installable. They are copied
  from `dexbinder-frontend/label-maker/public/` by the same build
- `docs/scan/` the card scanner's picture index, downloaded the first time Scan is used
- `docs/ja-sets.json` English names for Japanese sets released after the last build. Edit it straight on GitHub
  (no build): Find card picks it up the next time it opens. New Japanese sets show up in Find card on their own,
  with their Japanese name, until they get a line here

## Run it

Backend (from `dexbinder-backend/`):

    python -m venv venv
    venv\Scripts\python -m pip install -r ..\requirements.txt
    venv\Scripts\python manage.py migrate
    venv\Scripts\python manage.py createsuperuser
    venv\Scripts\python manage.py runserver

Copy `.env.example` to `.env` first and set your own secret key.

Frontend (from `dexbinder-frontend/`):

    npm install
    npm run dev
