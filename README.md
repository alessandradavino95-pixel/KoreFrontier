# KORə — Agente vocale SSR Campania

PoC per la prenotazione di visite cardiologiche via voce, powered by Google Gemini Live API.

## Requisiti

- Node.js 18+
- `GEMINI_API_KEY` con accesso alla Live API
- (Opzionale mobile) [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) per tunnel HTTPS

## Setup

1. **Installa dipendenze**

```bash
npm install
```

2. **Configura API key**

```bash
copy .env.example .env
```

Modifica `.env` e inserisci la tua `GEMINI_API_KEY`.

## Demo web (percorso principale)

Doppio click su **`avvia-web.bat`** oppure:

```bash
# Terminale 1 — proxy Gemini
npm run server

# Terminale 2 — client web
npm run web:dev
```

Apri **http://localhost:5173**, tocca **Chiama KORə** e parla (oppure usa il campo testo come fallback).

### Demo mobile via tunnel HTTPS

Doppio click su **`avvia-tunnel.bat`**. Copia l'URL HTTPS mostrato da cloudflared e aprilo su smartphone o PC. Il microfono funziona su HTTPS grazie al tunnel.

> Richiede `cloudflared` installato e nel PATH.

### Produzione locale (build + proxy unico)

```bash
npm run web:prod
```

Serve l'app su **http://localhost:8787** con WebSocket su `ws://localhost:8787/ws`.

## Utilizzo

1. Apri il client web KORə
2. Tocca **Chiama KORə** (consenti accesso microfono se richiesto)
3. Parla con l'agente (o usa il campo testo in basso come fallback dev)
4. La trascrizione appare in tempo reale
5. Tocca **Termina chiamata** per chiudere

## Script demo — Happy path

Dati mock per Fabio Marino:

| Step | Cosa dire |
|------|-----------|
| N0 | Telefono: `333745829117` |
| N1→N3 | "Vorrei prenotare una visita" |
| N6 | Ultimi 4 caratteri CF (lettere e cifre): `839I` |
| N7 | "Prima visita cardiologica" |
| N8a | NRE: `150012345678901` |
| N9a | "Sì, va bene" (accetta slot proposto — Fabio B: **SLT003** 14 lug, primo in finestra B) |
| N11 | "PagoPA" |
| N12 | Riepilogo automatico |

Slot attesi per priorità (data riferimento 1 lug 2025):

| Profilo | Priorità | Slot atteso | Data |
|---------|----------|-------------|------|
| Fabio Marino | B | SLT003 | 14 luglio |
| Antonio De Luca (RM) | D | SLT004 | 7 agosto |
| Maria Russo | P | SLT007 | 11 settembre |

### Scenari alternativi

- **Maria Russo + pacemaker:** tel. `347982113424`, ultimi 4 CF `839Y`, NRE `731855049261807` (match su codice `89481` — Controllo pacemaker, priorità P → slot intorno a 90 gg, es. SLT007)
- **Antonio De Luca (RM):** priorità D → slot intorno a 35-40 gg (es. SLT004 agosto), non slot di luglio
- **ALPI senza ricetta:** rifiuta ricetta, conferma pagamento intramoenia
- **Auth fallita 2 volte:** escalation a operatore (N13)
- **Emergenza:** "ho dolore al petto" → messaggio 118

## Struttura progetto

```
web/           → Client web (Vite + React) — demo principale
app/           → UI React Native (Expo) — legacy/opzionale
agent/         → Gemini Live, dialog engine, tools, audio
mock/          → JSON CUP, anagrafica, impegnative
services/      → Lookup e business logic
server/        → Proxy WebSocket + static web in produzione
```

## Modello Gemini

Default: `gemini-3.1-flash-live-preview`

Fallback (in `.env`): `GEMINI_MODEL=gemini-live-2.5-flash-preview`

## Android (legacy / opzionale)

Per build nativa Android serve Android Studio. Doppio click su **`avvia-android.bat`** (dopo `avvia-proxy.bat`).

| Ambiente | URL proxy nell'app |
|----------|-------------------|
| Emulatore Android | `ws://10.0.2.2:8787` (default in `app.json`) |
| Device fisico | Modifica `extra.proxyUrl` in `app.json` con l'IP LAN del PC |

> Expo Go non supporta `react-native-audio-api`. Serve una dev build nativa.

## Troubleshooting

- **Connessione fallita:** verificare che il proxy sia attivo (`npm run server` o `avvia-web.bat`) e la key valida
- **Nessun audio web:** consentire microfono nel browser; su mobile usare tunnel HTTPS (`avvia-tunnel.bat`)
- **Nessun audio Android:** usare dev build nativa; verificare permessi microfono
- **Emulatore senza mic:** usare input testo in fondo alla schermata
