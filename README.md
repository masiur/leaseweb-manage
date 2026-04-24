# Leaseweb VPS Manager

A small Node.js and Express web app for managing Leaseweb VPS instances through the Leaseweb publicCloud API.

## Setup

1. Install dependencies:

   ```sh
   npm install
   ```

2. Create your environment file:

   ```sh
   cp .env.example .env
   ```

3. Set `LEASEWEB_API_KEY` in `.env`.

4. Start the server:

   ```sh
   npm start
   ```

5. Open `http://127.0.0.1:3000`.

## Environment

- `LEASEWEB_API_KEY`: Required. Sent to Leaseweb as the `X-LSW-Auth` header.
- `LEASEWEB_API_BASE_URL`: Optional. Defaults to `https://api.leaseweb.com/publicCloud/v1/`.
- `HOST`: Optional. Defaults to `127.0.0.1`.
- `PORT`: Optional. Defaults to `3000`.

## Local API Routes

- `GET /api/health`
- `GET /api/vps`
- `GET /api/vps/:id`
- `POST /api/vps/:id/start`
- `POST /api/vps/:id/stop`
- `POST /api/vps/:id/reboot`
- `GET /api/vps/:id/images`
- `POST /api/vps/:id/reinstall` with `{ "imageId": "IMAGE_ID" }`

The backend forwards requests to the Leaseweb publicCloud VPS endpoints documented at:
https://developer.leaseweb.com/api-docs/services_v1.html

## Checks

Run syntax checks for the server and frontend JavaScript:

```sh
npm run check
```
