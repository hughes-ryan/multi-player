# Multiplayer Web Game

## Development Mode

To run frontend with Vite:

```bash
npm run dev
```

To run server:

```bash
npm run server
```

Frontend is served at port 5173.  
Backend is served at port 3000.

## Production Mode

```bash
npm run build
npm run server
```

Frontend and backend are served at port 3000

## Set up Ngrok

1. Create an account (https://ngrok.com/)
2. Follow instructions in the ngrok website to download ngrok agent
3. Add authtoken to the default ngrok.yml

```bash
ngrok config add-authtoken $YOUR_AUTHTOKEN
```

4. While the app server is running:

```bash
ngrok http 3000
```
