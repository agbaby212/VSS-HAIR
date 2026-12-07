# VSS Hair

A Nigerian beauty business website. Customers order hair online, send the order to the owner on WhatsApp and pay her bank account directly. They can also book salon or home-service appointments.

## Structure

- `client/`: React + Vite + TypeScript + Tailwind CSS (hosted on Vercel)
- `server/`: Node + Express + TypeScript + PostgreSQL (hosted on Render). Created in BE-T1
- `docs/`: task files and handoff files

## Run the client

    cd client
    cp .env.example .env.local
    npm install
    npm run dev

## Deploy the client to Vercel

1. Import the repository in Vercel and set **Root Directory** to `client`.
2. Use the Vite defaults: build command `npm run build`, output directory `dist`.
3. Add these environment variables in the Vercel project settings for Production (and Preview if needed):
   - `VITE_USE_MOCKS=false`
   - `VITE_API_URL=https://<your-api-host>/api/v1`
   - `VITE_WHATSAPP_NUMBER=<your-public-WhatsApp-number-with-country-code>`
4. Deploy. The Vercel rewrite serves the React app for direct visits to nested routes.

The local `.env.local` is ignored by Git and Vercel. Only use `VITE_*` variables for
public client configuration: Vite embeds them in browser JavaScript. Never put passwords,
database URLs, or private API keys in them. The client can be hosted independently, but
ordering, booking, and admin API features need the backend deployed at `VITE_API_URL`.
The backend source is not present in this checkout, so deploy that service separately
before expecting those API-backed features to work.

## Checks to run before every commit

    npm run lint
    npm run typecheck
    npm run test
    npm run build