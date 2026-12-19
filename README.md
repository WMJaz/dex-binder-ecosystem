# Dexbinder

A personal cert-lookup style app for ungraded Pokémon cards.

- `dexbinder-backend/` Django + Django REST Framework, SQLite
- `dexbinder-frontend/` React + Vite

- `docs/index.html` the slab label maker, a single page served by GitHub Pages. It is built from
  `dexbinder-frontend/src/label-maker/`, so do not edit it by hand:
  `npm run dev:labels` to work on it, `npm run build:labels` to rebuild it
- `docs/sw.js`, `docs/manifest.webmanifest` and the icons make it work offline and installable. They are copied
  from `dexbinder-frontend/label-maker/public/` by the same build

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
