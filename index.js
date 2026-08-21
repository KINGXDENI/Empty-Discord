const {
    Client,
    GatewayIntentBits,
    Collection,
    REST,
    Routes
} = require('discord.js');
const { DisTube } = require('distube');
const { YtDlpPlugin } = require('@distube/yt-dlp');
const { SpotifyPlugin } = require('@distube/spotify');
const { SoundCloudPlugin } = require('@distube/soundcloud');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const chalk = require('chalk');
require('dotenv').config({ path: path.join(__dirname, '.env') });

// Load Schemas agar terdaftar di Mongoose
require('./schemas/Guild');
require('./schemas/Playlist');
require('./schemas/TempChannel');
require('./schemas/TempDashboard');
require('./schemas/Blacklist');
require('./schemas/Afk');
require('./schemas/Level');
require('./schemas/RPG');

// Inisialisasi Client dengan Intents Lengkap (termasuk Presence untuk Smart Voice)
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildPresences // Wajib untuk fitur Smart Voice Naming
    ]
});

// Collection untuk menampung command
client.commands = new Collection();

// Setup DisTube (Music Player with yt-dlp, Spotify, SoundCloud)
client.distube = new DisTube(client, {
    emitNewSongOnly: true,
    emitAddSongWhenCreatingQueue: false,
    emitAddListWhenCreatingQueue: false,
    plugins: [
        new SpotifyPlugin({
            api: {
                clientId: process.env.SPOTIFY_CLIENT_ID,
                clientSecret: process.env.SPOTIFY_CLIENT_SECRET
            }
        }),
        new SoundCloudPlugin(),
        new YtDlpPlugin() // Disarankan ditaruh di posisi paling akhir
    ]
});

require('./handlers/distubeEvents')(client);
require('./handlers/antiCrash')(client);

// Fungsi Utama untuk Menjalankan Bot
async function startDiscordBot() {
    const token = process.env.DISCORD_TOKEN;
    const mongoURI = process.env.MONGO_URI;
    const clientId = process.env.CLIENT_ID;

    if (!token) return console.log(chalk.red('[Discord] ❌ Token tidak ditemukan di .env'));
    if (!mongoURI) return console.log(chalk.red('[MongoDB] ❌ Mongo URI tidak ditemukan di .env'));
    if (!clientId) return console.log(chalk.red('[Discord] ❌ CLIENT_ID tidak ditemukan di .env (Wajib untuk Slash Command)')); // <--- TAMBAHAN

    // 1. Connect MongoDB
    try {
        await mongoose.connect(mongoURI);
        console.log(chalk.green('[MongoDB] ✔ Terhubung ke Database!'));
    } catch (err) {
        console.error(chalk.red('[MongoDB] ❌ Gagal koneksi:'), err);
        return;
    }

    // 2. Load Slash Commands (Handler)
    const commandsToRegister = [];
    const foldersPath = path.join(__dirname, 'commands');

    // Cek apakah folder commands ada
    if (fs.existsSync(foldersPath)) {
        const commandFolders = fs.readdirSync(foldersPath);

        for (const folder of commandFolders) {
            const commandsPath = path.join(foldersPath, folder);
            const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

            for (const file of commandFiles) {
                const filePath = path.join(commandsPath, file);
                const command = require(filePath);

                // Simpan command ke Collection client
                if ('data' in command && 'execute' in command) {
                    client.commands.set(command.data.name, command);
                    commandsToRegister.push(command.data.toJSON());
                } else {
                    console.log(chalk.yellow(`[Warning] Command di ${filePath} tidak punya property 'data' atau 'execute'.`));
                }
            }
        }
    } else {
        console.log(chalk.yellow('[Info] Folder "commands" belum dibuat. Slash command dilewati.'));
    }

    // 3. Load Events (Handler)
    const eventsPath = path.join(__dirname, 'events');
    if (fs.existsSync(eventsPath)) {
        const eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js'));

        for (const file of eventFiles) {
            const filePath = path.join(eventsPath, file);
            const event = require(filePath);

            if (event.once) {
                client.once(event.name, (...args) => event.execute(...args, client));
            } else {
                client.on(event.name, (...args) => event.execute(...args, client));
            }
        }
    } else {
        console.log(chalk.yellow('[Info] Folder "events" belum dibuat.'));
    }

    // 4. Login Bot
    await client.login(token);

    // 5. Register Slash Commands ke Discord API
    if (commandsToRegister.length > 0) {
        const rest = new REST().setToken(token);
        try {
            console.log(chalk.blue(`[Slash] Refreshing ${commandsToRegister.length} commands...`));

            // --- PERBAIKAN: Hapus Command Ganda ---

            // A. Hapus Command Lokal (Guild) yang mungkin nyangkut
            // Ganti 'ID_SERVER_ANDA' dengan ID server tempat command double muncul, atau kosongkan jika ingin hapus di semua server saat bot join (agak berat).
            // Cara paling aman: Kita Timpa Global, dan reset Guild Command jika ada ID server di .env

            const TEST_GUILD_ID = process.env.TEST_GUILD_ID; // Tambahkan ini di .env jika ada

            // 1. Register GLOBAL Commands (Utama)
            await rest.put(
                Routes.applicationCommands(clientId), {
                body: commandsToRegister
            },
            );

            // 2. HAPUS Guild Commands (Jika ada sisa-sisa command lama di server tes)
            if (TEST_GUILD_ID) {
                await rest.put(
                    Routes.applicationGuildCommands(clientId, TEST_GUILD_ID), {
                    body: []
                } // Kirim array kosong untuk menghapus command lokal
                );
                console.log(chalk.yellow('[Slash] Menghapus duplikat command di Server Test.'));
            }

            console.log(chalk.green('[Slash] Successfully reloaded application (/) commands.'));
        } catch (error) {
            console.error('[Slash Error]', error);
        }
    }
}

// Jalankan bot jika file ini dieksekusi langsung
if (require.main === module) {
    startDiscordBot().catch(err => {
        console.error(chalk.red('[Discord Error]'), err);
    });
}

module.exports = { startDiscordBot, client };