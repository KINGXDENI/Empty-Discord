# 🤖 Discord Bot Standalone

Bot Discord mandiri yang dilengkapi dengan sistem Music Player (Lavalink/Kazagumo), Leveling & Rank Card (Canvacard), Mini RPG & Economy, Moderasi, Dynamic Voice Channel (J2C), dan AI Chat (Groq SDK).

---

## 📁 Struktur Folder

```text
discord-bot/
├── commands/            # Slash Commands
│   ├── info/            # Ping, bot stats
│   ├── level/           # Leaderboard, Rank card
│   ├── moderation/      # Ban, Kick, Warn
│   ├── music/           # 24/7, Play, Queue, Skip, Volume, etc.
│   ├── owner/           # Blacklist, Sync names
│   ├── rpg/             # Adventure, Dungeon, Duel, Gacha, Shop, Mine, etc.
│   └── utility/         # AFK, Setup, Resetup, Welcome, Report
├── events/              # Event Handlers (ready, interactionCreate, messageCreate, etc.)
├── handlers/            # kazagumoEvents, antiCrash
├── schemas/             # Mongoose Models (Guild, Level, RPG, Playlist, etc.)
├── utils/               # AI Handler, Dashboard generator, Level handler, RPG engine
├── .env                 # Environment variables (Token, DB, Lavalink)
├── .env.example         # Template konfigurasi environment
├── index.js             # Entry point utama bot
└── package.json         # Dependensi bot Discord
```

---

## 🚀 Cara Menjalankan Bot

### 1. Masuk ke Folder Discord Bot
```bash
cd discord-bot
```

### 2. Install Dependensi
```bash
npm install
```

### 3. Konfigurasi Environment (`.env`)
Pastikan file `.env` sudah diisi dengan data bot Anda:
```env
DISCORD_TOKEN=...
CLIENT_ID=...
TEST_GUILD_ID=...
MONGO_URI=...
GROQ_API_KEY=...
SPOTIFY_CLIENT_ID=...
SPOTIFY_CLIENT_SECRET=...
GENIUS_ACCESS_TOKEN=...

# Lavalink Nodes
LAVALINK_NAME_2=LavaLinkV4Cadangan
LAVALINK_URL_2=162.19.133.164:7918
LAVALINK_AUTH_2=D-Radio
LAVALINK_SECURE_2=false
```

### 4. Jalankan Bot
Mode Standar:
```bash
npm start
```
Mode Development (auto-reload):
```bash
npm run dev
```
