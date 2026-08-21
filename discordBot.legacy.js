const mongoose = require('mongoose');
const {
    Client,
    GatewayIntentBits,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    UserSelectMenuBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ChannelType,
    PermissionFlagsBits,
    ActivityType,
    AttachmentBuilder,
    Events
} = require('discord.js');
const { Connectors } = require("shoukaku");
const { Kazagumo } = require("kazagumo");
const Spotify = require('kazagumo-spotify');

const { Classic, ClassicPro, Dynamic } = require("sylphacard");
const { Client: GeniusClient } = require("genius-lyrics");
const getColors = require('get-image-colors');
const Groq = require('groq-sdk');
const chalk = require('chalk');

require('dotenv').config();
// --- MONGODB SCHEMAS ---

// 1. Guild Settings (Setup Channel, Dashboard, Theme)
const GuildSchema = new mongoose.Schema({
    guildId: {
        type: String,
        required: true,
        unique: true
    },
    guildName: String,
    aiChannel: String,
    musicChannel: String,
    reportChannel: String,
    dashboardId: String,
    cardTheme: {
        type: String,
        default: 'classic'
    },
    j2cChannel: String,
    interfaceChannel: String,
    warnings: [{
        userId: String,
        modId: String,
        reason: String,
        date: Number
    }]
});

// 2. Playlists (User Playlists)
const PlaylistSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true
    },
    name: {
        type: String,
        required: true
    },
    tracks: [String] // Array URL lagu
});

// 3. Temp Voice Channels (Agar data room tidak hilang saat restart)
const TempChannelSchema = new mongoose.Schema({
    channelId: {
        type: String,
        required: true,
        unique: true
    },
    guildId: String,
    ownerId: String,
    createdAt: {
        type: Number,
        default: Date.now
    }
});

// 4. Temp Dashboard (Untuk command !summon)
const TempDashboardSchema = new mongoose.Schema({
    guildId: {
        type: String,
        required: true
    },
    channelId: String,
    messageId: String
});

const BlacklistSchema = new mongoose.Schema({
    guildId: {
        type: String,
        required: true,
        unique: true
    },
    reason: {
        type: String,
        default: "Melanggar Terms of Service"
    },
    addedBy: String,
    date: {
        type: Number,
        default: Date.now
    }
});

const BlacklistModel = mongoose.model('Blacklist', BlacklistSchema);
const GuildModel = mongoose.model('Guild', GuildSchema);
const PlaylistModel = mongoose.model('Playlist', PlaylistSchema);
const TempChannelModel = mongoose.model('TempChannel', TempChannelSchema);
const TempDashboardModel = mongoose.model('TempDashboard', TempDashboardSchema);


const OWNER_ID = '654792511977422854';

const Nodes = [{
    name: 'Devine-Pro',
    url: 'top.kyrahost.xyz:2010',
    auth: 'Devine',
    secure: false
}];

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const genius = new GeniusClient(process.env.GENIUS_ACCESS_TOKEN);

let client;
let kazagumo;

const tempMsg = (channel, content) => {
    if (!channel) return;
    channel.send(content).then(msg => {
        setTimeout(() => msg.delete().catch(() => { }), 5000);
    }).catch(() => { });
};

const formatSeconds = (seconds) => {
    if (isNaN(seconds)) return "0:00";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
};

// --- AESTHETIC VOICE INTERFACE ---
const generateVoiceInterface = () => {
    const embed = new EmbedBuilder()
        .setAuthor({ name: 'VOICE CHANNEL MANAGER', iconURL: 'https://cdn.discordapp.com/emojis/866687435889246228.gif' })
        .setTitle('🔊 Create & Manage Your Own Room')
        .setDescription(`
        **Selamat Datang di Voice System!**
        Klik tombol di bawah ini untuk mengatur room pribadi kamu secara instan.
        
        > 💡 **Cara Pakai:**
        > 1. Masuk ke **[➕ Create Room]**
        > 2. Gunakan panel ini untuk mengontrol room kamu.
        
        👑 **Hanya Owner Room yang bisa mengubah pengaturan.**
        `)
        .setColor('#5865F2') // Blurple Discord
        .setThumbnail('https://cdn.discordapp.com/emojis/944863385737875496.png')
        .setImage('https://media.discordapp.net/attachments/1101138096277110864/1141364276183679057/music_banner.gif?width=800&height=200')
        .addFields(
            { name: '🔒 **Privacy & Access**', value: '`Lock` `Unlock` `Hide` `Show`', inline: true },
            { name: '👥 **User Management**', value: '`Trust` `Block` `Kick` `Limit`', inline: true },
            { name: '⚙️ **Room Settings**', value: '`Rename` `Transfer` `Claim`', inline: true }
        )
        .setFooter({ text: 'Powered by EmptyBot Voice System • Auto-Delete on Empty' });

    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('temp_lock').setEmoji('🔒').setLabel('Lock').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_unlock').setEmoji('🔓').setLabel('Unlock').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_hide').setEmoji('👻').setLabel('Hide').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_show').setEmoji('👁️').setLabel('Show').setStyle(ButtonStyle.Secondary)
    );

    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('temp_name').setEmoji('✏️').setLabel('Rename').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_limit').setEmoji('👥').setLabel('Limit').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_claim').setEmoji('👑').setLabel('Claim').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_delete').setEmoji('🗑️').setLabel('Delete').setStyle(ButtonStyle.Secondary)
    );

    const row3 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('temp_trust_menu').setEmoji('🤝').setLabel('Trust User').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_block_menu').setEmoji('🚫').setLabel('Block User').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_kick_menu').setEmoji('👟').setLabel('Kick User').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_transfer_menu').setEmoji('🔁').setLabel('Transfer').setStyle(ButtonStyle.Secondary)
    );

    return { embeds: [embed], components: [row1, row2, row3] };
};

// --- MUSIC CARD GENERATOR ---
async function generateMusicCard(track, position, theme = 'classic') {
    try {
        const progress = track.length > 0 ? Math.round((position / track.length) * 100) : 0;
        const thumbnail = track.thumbnail || 'https://i.imgur.com/7J6x5Wn.png';
        let bgHex = '#070707', accentHex = '#FF7A00', textHex = '#FFFFFF';
        try {
            const colors = await getColors(thumbnail);
            bgHex = colors[0].darken(2).hex();
            accentHex = colors[0].brighten(1.5).hex();
            if (colors.length > 1) textHex = colors[1].brighten(2).hex();
        } catch (err) { }
        const params = { thumbnailImage: thumbnail, backgroundColor: bgHex, progress: progress, progressColor: accentHex, progressBarColor: '#505050', name: track.title.substring(0, 30), nameColor: accentHex, author: track.author.substring(0, 20), authorColor: textHex, startTime: formatSeconds(position / 1000), endTime: formatSeconds(track.length / 1000), timeColor: accentHex };
        if (theme === 'classic_pro') return await ClassicPro ? ClassicPro(params) : Classic(params);
        if (theme === 'dynamic') return await Dynamic(params);
        return await Classic(params);
    } catch (err) { return null; }
}

const isDJ = (interaction, player) => {
    if (!player || !player.queue.current) return true;
    if (interaction.member.permissions.has(PermissionFlagsBits.Administrator)) return true;
    if (player.queue.current.requester && player.queue.current.requester.id === interaction.user.id) return true;
    return false;
};

async function getLyricsFromGenius(track) {
    try {
        const filterTitle = track.title.replace(/[\(\[](official|video|audio|mv|lyrics|lirik|hd|mq|hq)[\)\]]/ig, "").replace(/ft\.|feat\./ig, "").trim();
        const searches = await genius.songs.search(`${filterTitle} ${track.author}`);
        if (!searches || searches.length === 0) return null;
        let lyrics = await searches[0].lyrics();
        if (!lyrics) return null;
        const headerMatch = lyrics.search(/\[(Intro|Verse|Chorus|Bridge|Pre|Hook|Outro|Instrumental)/i);
        if (headerMatch !== -1) lyrics = lyrics.substring(headerMatch);
        return lyrics.replace(/\d*Embed$/, '').replace(/You might also like/g, '').trim();
    } catch (error) { return null; }
}

// --- LOGIKA AUTOPLAY (RADIO VIA SPOTIFY) ---
async function handleAutoplay(player) {
    // 1. Cek syarat dasar
    if (!player.data.get("autoplay") || player.queue.length > 0) return;

    // 2. Ambil lagu terakhir. Jika player baru mati, ambil dari history atau previous
    const previousTrack = player.previous || (player.data.get("history") && player.data.get("history")[0]);
    if (!previousTrack) return;

    try {
        // 3. SMART CLEANER: Membersihkan nama artis YouTube agar terbaca di Spotify
        // Contoh: "Linkin Park - Topic" -> "Linkin Park"
        // Contoh: "JustinBieberVEVO" -> "Justin Bieber"
        let artistName = previousTrack.author
            .replace(/\s?-?\s?Topic/gi, '')
            .replace(/VEVO/gi, '')
            .replace(/Official/gi, '')
            .trim();

        // Jika nama artis kosong/aneh, gunakan Judul Lagu saja
        const searchQuery = artistName.length > 0 ? artistName : previousTrack.title;

        console.log(`[Autoplay] Searching Spotify for: ${searchQuery} (Source: ${previousTrack.sourceName})`);

        // 4. Cari di SPOTIFY
        let result = await kazagumo.search(searchQuery, {
            requester: client.user,
            engine: 'spotify'
        });

        // 5. FALLBACK: Jika Spotify tidak ketemu, cari rekomendasi via YouTube Mix
        if (!result || !result.tracks.length) {
            console.log(`[Autoplay] Spotify zonk, fallback ke YouTube: ${previousTrack.title}`);
            result = await kazagumo.search(`ytsearch:${previousTrack.title} related audio`, {
                requester: client.user
            });
        }

        if (!result || !result.tracks.length) return;

        // 6. FILTER: Hapus lagu yang sama persis & lagu yang terlalu panjang (misal mix 1 jam)
        // Ambil 5 lagu teratas dari hasil pencarian untuk diacak
        const topTracks = result.tracks.slice(0, 10).filter(t =>
            t.identifier !== previousTrack.identifier && // Beda ID
            t.title !== previousTrack.title && // Beda Judul
            t.length < 600000 // Durasi di bawah 10 menit (hindari full album)
        );

        if (topTracks.length > 0) {
            // Pilih acak dari hasil filter
            const nextTrack = topTracks[Math.floor(Math.random() * topTracks.length)];

            player.queue.add(nextTrack);

            // PENTING: Jika player sudah berhenti (karena di-skip), paksa play
            if (!player.playing && !player.paused) player.play();

            updateDashboard(player.guildId, 'playing');
        }
    } catch (e) {
        console.error("[Autoplay Error]", e);
    }
}

// --- DASHBOARD UI ---
const generateDashboard = (status, player = null, cardTheme = 'classic') => {
    const isPlaying = status === 'playing' || status === 'paused';
    const embed = new EmbedBuilder();
    const currentTrack = player ? player.queue.current : null;
    const isAutoplay = player ? !!player.data.get("autoplay") : false;
    const is247 = player ? !!player.data.get("247") : false;

    const COLOR_PLAYING = '#1DB954';
    const COLOR_PAUSED = '#F1C40F';
    const COLOR_IDLE = '#2B2D31';

    if (isPlaying && currentTrack) {
        let sourceIcon = currentTrack.sourceName === 'youtube' ? '🔴 YouTube' : (currentTrack.sourceName === 'spotify' ? '🟢 Spotify' : '🎵 Music');
        embed.setAuthor({
            name: 'NOW PLAYING',
            iconURL: 'https://i.gifer.com/7d20.gif'
        });
        embed.setColor(status === 'paused' ? COLOR_PAUSED : COLOR_PLAYING);
        embed.setDescription(`## [${currentTrack.title}](${currentTrack.uri})`);
        embed.setImage('attachment://musicard.png');
        const djText = currentTrack.requester ? (currentTrack.requester.id === client.user.id ? '🤖 Auto' : `<@${currentTrack.requester.id}>`) : 'Unknown';
        embed.addFields({
            name: '👤 Requester',
            value: djText,
            inline: true
        }, {
            name: '⌛ Duration',
            value: `\`${formatSeconds(player.position / 1000)} / ${formatSeconds(currentTrack.length / 1000)}\``,
            inline: true
        }, {
            name: '🔊 Volume',
            value: `\`${player.volume}%\``,
            inline: true
        }, // Info Volume kembali
            {
                name: '💿 Source',
                value: `\`${sourceIcon}\``,
                inline: true
            }, {
            name: '♾️ Mode 24/7',
            value: is247 ? '`✅ ON`' : '`❌ OFF`',
            inline: true
        }, {
            name: '📻 Status',
            value: status === 'paused' ? '⏸️ **PAUSED**' : '▶️ **PLAYING**',
            inline: true
        }
        );
        const nextSong = player.queue.length > 0 ? player.queue[0].title : (isAutoplay ? "📻 Radio Mode" : "End of Queue");
        embed.setFooter({
            text: `Queue: ${player.queue.length} | Loop: ${player.loop.toUpperCase()} | Next: ${nextSong.substring(0, 30)}...`,
            iconURL: client.user.displayAvatarURL()
        });
    } else {
        embed.setAuthor({
            name: 'MUSIC DASHBOARD',
            iconURL: client.user.displayAvatarURL()
        });
        embed.setTitle('🎹 Ready to Play Music');
        embed.setDescription(`> **Ketik Judul Lagu atau Link di channel ini.**\n> **Pilih Radio Preset di bawah untuk musik instan.**`);
        embed.setColor(COLOR_IDLE);
        embed.setImage('https://media.discordapp.net/attachments/1101138096277110864/1141364276183679057/music_banner.gif?width=800&height=200');
        embed.addFields({
            name: '💤 Status',
            value: '`Waiting...`',
            inline: true
        }, {
            name: '♾️ Autoplay',
            value: isAutoplay ? '`✅ ON`' : '`❌ OFF`',
            inline: true
        }, {
            name: '🕒 24/7 Mode',
            value: is247 ? '`✅ ON`' : '`❌ OFF`',
            inline: true
        });
        embed.setFooter({
            text: 'Powered by EmptyBot Music System'
        });
    }

    // Row 1: Controls
    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(status === 'paused' ? 'resume' : 'pause').setEmoji(status === 'paused' ? '▶️' : '⏸️').setStyle(status === 'paused' ? ButtonStyle.Success : ButtonStyle.Secondary).setDisabled(!isPlaying),
        new ButtonBuilder().setCustomId('stop').setEmoji('⏹️').setStyle(ButtonStyle.Danger).setDisabled(!isPlaying),
        new ButtonBuilder().setCustomId('skip').setEmoji('⏭️').setStyle(ButtonStyle.Primary).setDisabled(!isPlaying),
        new ButtonBuilder().setCustomId('loop').setEmoji('🔁').setStyle(player && player.loop !== 'none' ? ButtonStyle.Success : ButtonStyle.Secondary).setDisabled(!isPlaying),
        new ButtonBuilder().setCustomId('shuffle').setEmoji('🔀').setStyle(ButtonStyle.Secondary).setDisabled(!isPlaying)
    );

    // Row 2: Seek, 24/7, Autoplay, Volume (Gabungan)
    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('seek_rw').setEmoji('⏪').setLabel('-10s').setStyle(ButtonStyle.Secondary).setDisabled(!isPlaying),
        new ButtonBuilder().setCustomId('seek_ff').setEmoji('⏩').setLabel('+10s').setStyle(ButtonStyle.Secondary).setDisabled(!isPlaying),
        new ButtonBuilder().setCustomId('mode_247').setEmoji('🛡️').setStyle(is247 ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('autoplay').setEmoji('📻').setStyle(isAutoplay ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('vol_menu').setEmoji('🔊').setLabel('Volume').setStyle(ButtonStyle.Secondary).setDisabled(!isPlaying)
    );

    // Row 3: Filter
    const filterMenu = new StringSelectMenuBuilder().setCustomId('filter_select').setPlaceholder('🎛️ Audio Filters').setDisabled(!isPlaying).addOptions(
        new StringSelectMenuOptionBuilder().setLabel('Reset Filter').setValue('normal').setEmoji('💿'),
        new StringSelectMenuOptionBuilder().setLabel('Bass Boost').setValue('equalizer').setEmoji('🔊'),
        new StringSelectMenuOptionBuilder().setLabel('Nightcore').setValue('timescale').setEmoji('🌙'),
        new StringSelectMenuOptionBuilder().setLabel('Vaporwave').setValue('vaporwave').setEmoji('📼'),
        new StringSelectMenuOptionBuilder().setLabel('8D Audio').setValue('rotation').setEmoji('🎧')
    );
    const row3 = new ActionRowBuilder().addComponents(filterMenu);

    // Row 4: Radio
    const radioMenu = new StringSelectMenuBuilder().setCustomId('radio_select').setPlaceholder('📡 Select Live Radio / Genre').addOptions(
        new StringSelectMenuOptionBuilder().setLabel('Lofi Girl (Study/Relax)').setValue('radio_lofi').setEmoji('☕'),
        new StringSelectMenuOptionBuilder().setLabel('Gaming Music (NCS)').setValue('radio_gaming').setEmoji('🎮'),
        new StringSelectMenuOptionBuilder().setLabel('Sleep / Rain').setValue('radio_sleep').setEmoji('🌧️'),
        new StringSelectMenuOptionBuilder().setLabel('Indo Pop Hits').setValue('radio_indo').setEmoji('🇮🇩'),
        new StringSelectMenuOptionBuilder().setLabel('K-Pop Trending').setValue('radio_kpop').setEmoji('🇰🇷')
    );
    const row4 = new ActionRowBuilder().addComponents(radioMenu);

    // Row 5: Extras & Manage Song (Jump + Delete)
    const row5 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('pl_menu').setLabel('Playlist').setEmoji('📂').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('open_theme').setEmoji('🎨').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('lyrics').setEmoji('📝').setStyle(ButtonStyle.Secondary).setDisabled(!isPlaying),
        new ButtonBuilder().setCustomId('show_history').setEmoji('📜').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('manage_song').setLabel('Song').setEmoji('🛠️').setStyle(ButtonStyle.Secondary).setDisabled(!isPlaying || (player && player.queue.length === 0)) // TOMBOL GABUNGAN
    );

    return {
        embeds: [embed],
        components: [row1, row2, row3, row4, row5]
    };
};

// --- UPDATE DASHBOARD HELPER ---
async function updateDashboard(guildId, status) {
    const guildSettings = await GuildModel.findOne({ guildId: guildId });

    // Ambil theme dari DB, default ke 'classic'
    const currentTheme = (guildSettings && guildSettings.cardTheme) ? guildSettings.cardTheme : 'classic';

    const player = kazagumo.players.get(guildId);
    const dashboardData = generateDashboard(status, player, currentTheme);

    let files = [];
    if (status === 'playing' && player && player.queue.current) {
        const buffer = await generateMusicCard(player.queue.current, player.position, currentTheme);
        if (buffer) files.push(new AttachmentBuilder(buffer, { name: 'musicard.png' }));
    }
    dashboardData.files = files;

    // 1. UPDATE MAIN DASHBOARD
    if (guildSettings && guildSettings.musicChannel && guildSettings.dashboardId) {
        try {
            const channel = await client.channels.fetch(guildSettings.musicChannel);
            if (channel) {
                try {
                    const message = await channel.messages.fetch(guildSettings.dashboardId);
                    if (message) await message.edit(dashboardData);
                } catch (fetchErr) {
                    const newMsg = await channel.send(dashboardData);
                    // Update DB jika pesan lama hilang
                    guildSettings.dashboardId = newMsg.id;
                    await guildSettings.save();
                }
            }
        } catch (err) { console.error('[Update Dash Error]', err); }
    }

    // 2. UPDATE TEMP DASHBOARD (!summon)
    // Ganti tempDashboards.get() dengan TempDashboardModel
    const temp = await TempDashboardModel.findOne({ guildId: guildId });
    if (temp) {
        try {
            const channel = await client.channels.fetch(temp.channelId);
            if (channel) {
                const message = await channel.messages.fetch(temp.messageId);
                if (message) await message.edit(dashboardData);
            }
        } catch (e) {
            await TempDashboardModel.deleteOne({ guildId: guildId });
        }
    }
}

async function cleanTempDashboard(guildId) {
    const temp = await TempDashboardModel.findOne({ guildId: guildId });
    if (temp) {
        try {
            const channel = await client.channels.fetch(temp.channelId);
            if (channel) {
                const msg = await channel.messages.fetch(temp.messageId);
                if (msg) await msg.delete();
            }
        } catch (e) { }
        await TempDashboardModel.deleteOne({ guildId: guildId });
    }
}

// --- MAIN START FUNCTION ---
async function startDiscordBot() {
    const token = process.env.DISCORD_TOKEN;
    const mongoURI = process.env.MONGO_URI;

    if (!token) return console.log(chalk.red('[Discord] ❌ Token tidak ditemukan di .env'));
    if (!mongoURI) return console.log(chalk.red('[MongoDB] ❌ Mongo URI tidak ditemukan di .env'));

    // CONNECT TO MONGODB
    try {
        await mongoose.connect(mongoURI);
        console.log(chalk.green('[MongoDB] ✔ Terhubung ke Database!'));
    } catch (err) {
        console.error(chalk.red('[MongoDB] ❌ Gagal koneksi:'), err);
        return;
    }

    client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.GuildPresences] });

    kazagumo = new Kazagumo({
        defaultSearchEngine: "youtube",
        plugins: [
            new Spotify({
                clientId: process.env.SPOTIFY_CLIENT_ID,
                clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
                playlistPageLimit: 1,
                albumPageLimit: 1,
                searchLimit: 10,
                searchMarket: 'ID',
            }),
        ],
        send: (guildId, payload) => {
            const guild = client.guilds.cache.get(guildId);
            if (guild) guild.shard.send(payload);
        }
    }, new Connectors.DiscordJS(client), Nodes);

    kazagumo.shoukaku.on('ready', (name) => console.log(chalk.magenta(`[Lavalink] Node ${name} is ready!`)));
    kazagumo.shoukaku.on('error', (name, error) => console.error(`[Lavalink] Node ${name} error:`, error));

    kazagumo.on("playerStart", (player, track) => {
        client.user.setActivity(track.title, { type: ActivityType.Listening });
        // --- FITUR BARU: Update Voice Channel Status ---
        try {
            const voiceChannel = client.channels.cache.get(player.voiceId);
            if (voiceChannel) {
                // Memotong judul jika kepanjangan (max 500 chars limit, kita ambil 50-100 biar aman)
                const statusText = `🎵 Now Playing: ${track.title.substring(0, 50)}`;

                // PERBAIKAN: Gunakan .edit({ status: ... }) bukan .setStatus()
                voiceChannel.edit({
                    status: statusText
                }).catch(e => {
                    // Abaikan error jika bot tidak punya izin "Manage Channels" atau "Set Voice Channel Status"
                    // console.log('Gagal set status VC (Mungkin kurang permission):', e.message); 
                });
            }
        } catch (err) {
            console.log('Error update status:', err);
        }
        // -----------------------------------------------
        let history = player.data.get("history") || [];
        history.unshift(track);
        if (history.length > 20) history.pop();
        player.data.set("history", history);
        updateDashboard(player.guildId, 'playing');
    });

    kazagumo.on("playerEnd", (player) => {
        if (player.data.get("radioLoading")) return;
        // Panggil autoplay jika antrian kosong
        if (player.queue.length === 0) {
            handleAutoplay(player);
        }

        setTimeout(() => {
            // Cek status terakhir, jika autoplay jalan, statusnya 'playing'
            const status = player.playing ? 'playing' : (player.queue.length === 0 ? 'idle' : 'playing');
            updateDashboard(player.guildId, status);
        }, 1000); // Delay sedikit diperlama agar Autoplay sempat masuk queue
    });

    kazagumo.on("playerEmpty", (player) => {
        client.user.setActivity('Waiting for requests', {
            type: ActivityType.Watching
        });
        handleAutoplay(player);

        // Timeout untuk leave channel
        setTimeout(() => {
            const currentPlayer = kazagumo.players.get(player.guildId);
            // CEK 24/7: Jika mode 24/7 aktif, JANGAN destroy player/bot
            if (currentPlayer && currentPlayer.data.get("247")) return;

            if (currentPlayer && currentPlayer.queue.length === 0 && !currentPlayer.playing) {
                updateDashboard(player.guildId, 'idle');
                cleanTempDashboard(player.guildId);
                currentPlayer.destroy();
                const channel = client.channels.cache.get(player.textId);
                if (channel) tempMsg(channel, "👋 Musik selesai. Bot pamit ya! (Aktifkan 24/7 agar bot stay)");
            }
        }, 300000); // 5 menit idle
    });

    client.once(Events.ClientReady, (c) => {
        console.log(chalk.bgBlue.white(' [Discord] '), chalk.green(`✔ Bot siap sebagai ${c.user.tag}`));

        // --- ROTATING STATUS ---
        const statuses = [
            { name: 'Musik 24/7 🎵', type: ActivityType.Listening },
            { name: `Melayani ${client.guilds.cache.size} Server 🌐`, type: ActivityType.Watching },
            { name: '!setup untuk memulai 🛠️', type: ActivityType.Playing },
            { name: 'EmptyBot v2.0 🤖', type: ActivityType.Compressing }
        ];

        let index = 0;
        setInterval(() => {
            const status = statuses[index];
            client.user.setActivity(status.name, { type: status.type });
            index = (index + 1) % statuses.length;
        }, 10000); // Ganti setiap 10 detik
    });

    // --- EVENT: VOICE STATE UPDATE (JOIN TO CREATE) ---
    client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
        const guildId = newState.guild.id;
        const settings = await GuildModel.findOne({ guildId: guildId });

        // 1. User Join "Create Room"
        if (settings && settings.j2cChannel && newState.channelId === settings.j2cChannel) {
            const user = newState.member.user;
            const member = newState.member;
            const category = newState.channel.parent;

            // --- LOGIKA SMART NAMING ---
            let roomName = `🎧 ${user.username}'s Room`; // Nama Default

            // Cek Aktivitas User (Game/Spotify/dll)
            if (member.presence && member.presence.activities.length > 0) {
                const activity = member.presence.activities[0];

                // Jika sedang main Game
                if (activity.type === ActivityType.Playing) {
                    roomName = `🎮 ${activity.name}`;
                }
                // Jika sedang dengar Spotify/Music
                else if (activity.type === ActivityType.Listening) {
                    roomName = `🎵 ${activity.name}`;
                }
                // Jika sedang Streaming
                else if (activity.type === ActivityType.Streaming) {
                    roomName = `🔴 Live: ${activity.name}`;
                }
            }
            // ---------------------------

            // Buat Voice Channel Baru dengan Nama Pintar
            const createdChannel = await newState.guild.channels.create({
                name: roomName,
                type: ChannelType.GuildVoice,
                parent: category,
                permissionOverwrites: [{
                    id: user.id,
                    allow: [PermissionFlagsBits.ManageChannels, PermissionFlagsBits.Connect, PermissionFlagsBits.MoveMembers]
                }]
            });

            // Pindahkan user ke channel baru
            await newState.setChannel(createdChannel);

            await TempChannelModel.create({
                channelId: createdChannel.id,
                guildId: guildId,
                ownerId: user.id
            });
        }

        // 2. User Leave Temp Channel (Auto Delete)
        if (oldState.channelId) {
            // Cek apakah channel yang ditinggalkan ada di DB TempChannel
            const tempChannelData = await TempChannelModel.findOne({
                channelId: oldState.channelId
            });

            if (tempChannelData) {
                const channel = oldState.channel;
                // Jika channel kosong (0 member), hapus dari Discord DAN DB
                if (channel && channel.members.size === 0) {
                    await channel.delete().catch(() => { });
                    await TempChannelModel.deleteOne({
                        channelId: oldState.channelId
                    });
                }
            }
        }
    });

    client.on(Events.MessageCreate, async (message) => {
        if (message.author.bot) return;

        const isBlacklisted = await BlacklistModel.findOne({ guildId: message.guild.id });
        if (isBlacklisted) {
            // Jika owner bot yang mengetik, biarkan (agar bisa unblacklist), selain itu abaikan
            if (message.author.id !== OWNER_ID) return;
        }

        // --- PERBAIKAN: BACA DARI MONGODB, BUKAN LOADDB ---
        let guildSettings = await GuildModel.findOne({ guildId: message.guild.id });

        if (guildSettings && guildSettings.guildName !== message.guild.name) {
            guildSettings.guildName = message.guild.name;
            await guildSettings.save();
        }
        // --------------------------------------------------

        // Cek null safe (?.) agar tidak error jika guildSettings belum ada
        if (guildSettings?.aiChannel === message.channel.id) return handleAI(message, message.content);
        if (guildSettings?.musicChannel === message.channel.id) {
            if (message.deletable) setTimeout(() => message.delete().catch(() => { }), 500);
            return handleMusicRequest(message, message.content);
        }

        const prefix = '!';
        if (!message.content.startsWith(prefix)) return;
        const args = message.content.slice(prefix.length).trim().split(/ +/);
        const command = args.shift().toLowerCase();

        if (command === 'setup') await handleSetup(message);
        if (command === 'resetup') await handleResetup(message);
        // --- OWNER COMMAND: SYNC GUILD NAMES ---
        if (command === 'syncnames') {
            // 1. Cek Permission (Hanya Owner)
            if (message.author.id !== OWNER_ID) return message.reply('❌ Command ini khusus Owner Bot.');

            const msg = await message.reply('⏳ **Memulai Sinkronisasi...**\nSedang mengambil nama server dari Discord dan menyimpannya ke MongoDB...');

            try {
                // 2. Ambil semua data server yang ada di Database
                const allData = await GuildModel.find({});
                let updatedCount = 0;
                let notFoundCount = 0;

                // 3. Loop setiap data di database
                for (const doc of allData) {
                    // Cek apakah bot masih ada di server tersebut
                    const guild = client.guilds.cache.get(doc.guildId);

                    if (guild) {
                        // Jika bot ada, update nama sesuai nama asli di Discord
                        doc.guildName = guild.name;
                        await doc.save();
                        updatedCount++;
                    } else {
                        // Jika bot sudah tidak di server itu (tapi data masih ada)
                        // Kita beri tanda agar tidak error/null
                        if (!doc.guildName) {
                            doc.guildName = `Unknown Server (${doc.guildId})`;
                            await doc.save();
                        }
                        notFoundCount++;
                    }
                }

                // 4. Laporan Selesai
                return msg.edit(`✅ **Sinkronisasi Selesai!**\n\n📊 **Statistik:**\n- Berhasil Update Nama: **${updatedCount}** server\n- Bot Tidak Ditemukan/Keluar: **${notFoundCount}** server\n- Total Data: **${allData.length}**`);

            } catch (err) {
                console.error(err);
                return msg.edit(`❌ Terjadi error saat sinkronisasi: \`${err.message}\``);
            }
        }
        if (command === 'vn') {
            if (!args.length) return tempMsg(message.channel, '❌ Ketik teks yang mau diomongin!');
            if (!message.member.voice.channel) return tempMsg(message.channel, '❌ Masuk Voice Channel dulu!');

            const text = args.join(' ');
            // Menggunakan Google Translate TTS (Bahasa Indonesia)
            const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&q=${encodeURIComponent(text)}&tl=id`;

            let player = kazagumo.players.get(message.guild.id);
            if (!player) {
                player = await kazagumo.createPlayer({
                    guildId: message.guild.id,
                    textId: message.channel.id,
                    voiceId: message.member.voice.channel.id,
                    volume: 100,
                    deaf: true
                });
                player.data.set("autoplay", false);
                player.data.set("history", []);
            }

            // Play TTS url
            try {
                // Kita gunakan method resolve langsung karena ini URL langsung
                const result = await kazagumo.search(ttsUrl, {
                    requester: message.author,
                    engine: 'youtube'
                });
                // Note: engine 'youtube' disini hanya fallback, kazagumo pintar mendeteksi URL http

                if (result.tracks.length) {
                    player.queue.add(result.tracks[0]);
                    if (!player.playing && !player.paused) player.play();
                    message.react('🗣️');
                } else {
                    tempMsg(message.channel, "❌ Gagal memproses suara.");
                }
            } catch (e) {
                console.error(e);
                tempMsg(message.channel, "❌ Error TTS.");
            }
            return;
        }
        // --- COMMAND REPORT (User mengetik !report) ---
        if (command === 'report') {
            const embed = new EmbedBuilder()
                .setTitle('📢 PUSAT PENGADUAN & LAPORAN')
                .setDescription('Temukan bug? Atau ada member yang melanggar rules?\nTekan tombol di bawah untuk membuat laporan rahasia ke Admin.')
                .setColor('Red')
                .setThumbnail('https://cdn-icons-png.flaticon.com/512/4942/4942441.png')
                .setFooter({
                    text: 'Identitas pelapor aman & tercatat di sistem.'
                });

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('btn_open_report')
                    .setLabel('Buat Laporan')
                    .setEmoji('📩')
                    .setStyle(ButtonStyle.Danger)
            );

            return message.reply({
                embeds: [embed],
                components: [row]
            });
        }
        // --- OWNER COMMAND: BLACKLIST MANAGER ---
        if (command === 'blacklist') {
            if (message.author.id !== OWNER_ID) return;

            const sub = args[0]?.toLowerCase(); // add, remove, list, info
            const targetId = args[1];
            const reason = args.slice(2).join(' ') || 'Melanggar Terms of Service';

            // 1. LIST SEMUA SERVER BLACKLIST
            if (sub === 'list') {
                const allBans = await BlacklistModel.find({});
                if (allBans.length === 0) return message.reply('✅ Tidak ada server yang di-blacklist saat ini.');

                const listEmbed = new EmbedBuilder()
                    .setTitle(`📜 Daftar Hitam Server (${allBans.length})`)
                    .setColor('DarkRed')
                    .setDescription(allBans.map((b, i) => `**${i + 1}.** \`${b.guildId}\` - ${b.reason.substring(0, 30)}...`).join('\n'))
                    .setFooter({ text: 'Gunakan !blacklist info <ID> untuk detail.' });

                return message.reply({ embeds: [listEmbed] });
            }

            // 2. INFO SERVER
            if (sub === 'info') {
                const data = await BlacklistModel.findOne({ guildId: targetId });
                if (!data) return message.reply('❌ ID Server tersebut bersih (tidak ada di blacklist).');

                const infoEmbed = new EmbedBuilder()
                    .setTitle('🕵️ Blacklist Intelligence')
                    .setColor('Red')
                    .addFields(
                        { name: 'Target ID', value: `\`${data.guildId}\``, inline: true },
                        { name: 'Executor', value: `${data.addedBy}`, inline: true },
                        { name: 'Reason', value: `${data.reason}` },
                        { name: 'Date', value: `<t:${Math.floor(data.date / 1000)}:R>` }
                    );
                return message.reply({ embeds: [infoEmbed] });
            }

            // 3. ADD BLACKLIST
            if (sub === 'add') {
                // JIKA TIDAK ADA ID, TAMPILKAN MENU DROP-DOWN
                if (!targetId) {
                    // Ambil semua server yang sudah SETUP di database
                    const registeredGuilds = await GuildModel.find({});

                    if (registeredGuilds.length === 0) return message.reply('❌ Belum ada server yang melakukan setup.');

                    // Filter server yang SUDAH di blacklist agar tidak muncul lagi
                    const blacklistedIds = (await BlacklistModel.find({})).map(b => b.guildId);
                    const availableGuilds = registeredGuilds.filter(g => !blacklistedIds.includes(g.guildId));

                    if (availableGuilds.length === 0) return message.reply('✅ Semua server yang terdaftar sudah aman (atau sudah di-blacklist semua).');

                    const menu = new StringSelectMenuBuilder()
                        .setCustomId('blacklist_select')
                        .setPlaceholder('Pilih Server untuk di-Blacklist')
                        .addOptions(
                            availableGuilds.slice(0, 25).map(g =>
                                new StringSelectMenuOptionBuilder()
                                    .setLabel(g.guildName || 'Unknown Server') // Tampilkan Nama
                                    .setValue(g.guildId) // Value tetap ID
                                    .setDescription(`ID: ${g.guildId}`)
                                    .setEmoji('🚫')
                            )
                        );

                    const row = new ActionRowBuilder().addComponents(menu);
                    return message.reply({ content: '📜 **Pilih Target Eksekusi:**', components: [row] });
                }

                // --- LOGIKA MANUAL (JIKA KETIK ID) ---
                const existing = await BlacklistModel.findOne({ guildId: targetId });
                if (existing) return message.reply('⚠️ Server ini sudah ada di blacklist.');

                await BlacklistModel.create({
                    guildId: targetId,
                    reason: reason,
                    addedBy: message.author.tag
                });

                const targetGuild = client.guilds.cache.get(targetId);
                let statusLeave = "Bot tidak ada di server tersebut.";

                if (targetGuild) {
                    await targetGuild.leave().catch(() => { });
                    statusLeave = `✅ Bot berhasil keluar dari **${targetGuild.name}**.`;
                }

                const successEmbed = new EmbedBuilder()
                    .setTitle('🔨 The Ban Hammer Has Spoken')
                    .setColor('DarkRed')
                    .setDescription(`Server ID \`${targetId}\` berhasil dieksekusi.`)
                    .addFields(
                        { name: '📝 Alasan', value: reason },
                        { name: '📉 Status Leave', value: statusLeave }
                    )
                    .setTimestamp();

                return message.reply({ embeds: [successEmbed] });
            }

            // 4. REMOVE BLACKLIST
            else if (sub === 'remove') {
                // JIKA TIDAK ADA ID, TAMPILKAN MENU DROP-DOWN
                if (!targetId) {
                    const blacklistedServers = await BlacklistModel.find({});

                    if (blacklistedServers.length === 0) return message.reply('✅ Daftar blacklist saat ini kosong.');

                    const menu = new StringSelectMenuBuilder()
                        .setCustomId('blacklist_remove_select')
                        .setPlaceholder('Pilih Server untuk Dipulihkan')
                        .addOptions(
                            blacklistedServers.slice(0, 25).map(b =>
                                new StringSelectMenuOptionBuilder()
                                    .setLabel(b.guildId) // Label ID karena nama sudah dihapus saat ban
                                    .setValue(b.guildId)
                                    .setDescription(`Reason: ${b.reason.substring(0, 50)}...`)
                                    .setEmoji('🔓')
                            )
                        );

                    const row = new ActionRowBuilder().addComponents(menu);
                    return message.reply({
                        content: '🔓 **Pilih Server untuk Dihapus dari Blacklist:**',
                        components: [row]
                    });
                }

                // --- LOGIKA MANUAL (JIKA KETIK ID) ---
                const result = await BlacklistModel.deleteOne({
                    guildId: targetId
                });

                if (result.deletedCount > 0) {
                    return message.reply(`✅ **PENGAMPUNAN DIBERIKAN.**\nServer \`${targetId}\` telah dihapus dari blacklist.`);
                } else {
                    return message.reply('❌ ID server tidak ditemukan di database.');
                }
            }

            else {
                return message.reply('❓ **Syntax:** `!blacklist <add/remove/list/info> [ID] [Alasan]`');
            }
        }
        if (command === 'summon') {
            if (!message.member.voice.channel) return message.reply('❌ Masuk Voice Channel dulu!');
            await cleanTempDashboard(message.guild.id);
            let player = kazagumo.players.get(message.guild.id);
            if (!player) {
                player = await kazagumo.createPlayer({ guildId: message.guild.id, textId: message.channel.id, voiceId: message.member.voice.channel.id, volume: 100, deaf: true });
                player.data.set("autoplay", false); player.data.set("history", []);
            } else { player.setTextChannel(message.channel.id); }
            const currentTheme = (guildSettings && guildSettings.cardTheme) ? guildSettings.cardTheme : 'classic';
            const dashboardData = generateDashboard(player.playing ? 'playing' : 'idle', player, currentTheme);
            if (player.playing && player.queue.current) {
                const buffer = await generateMusicCard(player.queue.current, player.position, currentTheme);
                if (buffer) dashboardData.files = [new AttachmentBuilder(buffer, { name: 'musicard.png' })];
            }
            const msg = await message.channel.send(dashboardData);
            await TempDashboardModel.findOneAndUpdate(
                { guildId: message.guild.id },
                { channelId: message.channel.id, messageId: msg.id },
                { upsert: true, new: true }
            );
            message.reply({ content: `✅ Dashboard dipanggil!`, ephemeral: true });
        }
        if (command === 'play') {
            if (args.length === 0) return message.reply('❌ Masukkan judul lagu!');
            return handleMusicRequest(message, args.join(' '));
        }

        // MODERATION
        if (['kick', 'ban', 'warn'].includes(command)) {
            const target = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
            if (!target) return message.reply('❌ User tidak ditemukan.');
            if (target.id === OWNER_ID) return message.reply('🛑 **AKSES DITOLAK:** Tidak bisa moderasi Owner!');

            if (command === 'kick') {
                if (!message.member.permissions.has(PermissionFlagsBits.KickMembers)) return message.reply('❌ Izin ditolak.');
                await target.kick().then(() => message.reply(`👟 ${target.user.tag} di-kick.`)).catch(e => message.reply('❌ Gagal kick.'));
            } else if (command === 'ban') {
                if (!message.member.permissions.has(PermissionFlagsBits.BanMembers)) return message.reply('❌ Izin ditolak.');
                await target.ban().then(() => message.reply(`🔨 ${target.user.tag} di-ban.`)).catch(e => message.reply('❌ Gagal ban.'));
            } else if (command === 'warn') {
                if (!message.member.permissions.has(PermissionFlagsBits.ModerateMembers)) return message.reply('❌ Izin ditolak.');

                // --- PERBAIKAN: SIMPAN WARNING KE MONGODB ---
                await GuildModel.findOneAndUpdate(
                    { guildId: message.guild.id },
                    {
                        $push: {
                            warnings: {
                                userId: target.id,
                                modId: message.author.id,
                                reason: args.slice(1).join(' ') || '-',
                                date: Date.now()
                            }
                        }
                    },
                    { upsert: true }
                );
                // --------------------------------------------

                message.reply(`⚠️ ${target.user.tag} di-warn.`);
            }
        }
    });

    // --- INTERAKSI TOMBOL ---
    client.on(Events.InteractionCreate, async (interaction) => {

        // --- BLACKLIST CHECKER (INTERACTION) ---
        const isBlacklisted = await BlacklistModel.findOne({
            guildId: interaction.guild.id
        });
        if (isBlacklisted) {
            // Embed Tampilan "Security Alert"
            const banEmbed = new EmbedBuilder()
                .setTitle('⛔ SECURITY SYSTEM ALERT')
                .setDescription(`**AKSES DITOLAK / ACCESS DENIED**\nServer ini telah masuk dalam daftar hitam (Blacklist) sistem kami.`)
                .setColor('#8B0000') // Merah Darah Gelap
                .setThumbnail('https://media.discordapp.net/attachments/1101138096277110864/1141366627774730240/banned.gif') // Ganti dengan GIF palu ban atau sirine
                .addFields({
                    name: '📅 Tanggal Blokir',
                    value: `<t:${Math.floor(isBlacklisted.date / 1000)}:F>`,
                    inline: true
                }, {
                    name: '👮 Dieksekusi Oleh',
                    value: `\`${isBlacklisted.addedBy || 'System'}\``,
                    inline: true
                }, {
                    name: '📝 Alasan Pelanggaran',
                    value: `\`\`\`diff\n- ${isBlacklisted.reason}\n\`\`\``,
                    inline: false
                })
                .setFooter({
                    text: 'Proteksi Sistem EmptyBot • ID: ' + interaction.guild.id
                })
                .setTimestamp();

            // Tombol Banding (Support Server)
            const banRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setLabel('Ajukan Banding (Appeal)')
                    .setEmoji('🛡️')
                    .setStyle(ButtonStyle.Link)
                    .setURL('https://discord.gg/link-server-support-kamu') // GANTI DENGAN LINK DISCORD KAMU
            );

            if (interaction.isRepliable()) {
                return interaction.reply({
                    content: '',
                    embeds: [banEmbed],
                    components: [banRow],
                    ephemeral: true
                });
            }
            return;
        }
        // --- 1. MODAL SUBMIT ---
        if (interaction.isModalSubmit()) {
            if (interaction.customId === 'pl_save_modal') {
                await interaction.deferReply({ ephemeral: true });
                const name = interaction.fields.getTextInputValue('pl_name_input');
                const player = kazagumo.players.get(interaction.guild.id);

                if (!player || (player.queue.length === 0 && !player.queue.current)) {
                    return interaction.editReply('❌ Tidak ada lagu untuk disimpan.');
                }

                // Ambil lagu saat ini + antrian
                const tracksToSave = [];
                if (player.queue.current) tracksToSave.push(player.queue.current.uri);
                player.queue.forEach(t => tracksToSave.push(t.uri));

                // --- UPDATE MONGODB ---
                // Simpan atau Update jika nama playlist sama (Upsert)
                await PlaylistModel.findOneAndUpdate(
                    { userId: interaction.user.id, name: name },
                    { tracks: tracksToSave },
                    { upsert: true, new: true }
                );

                return interaction.editReply(`✅ Playlist **"${name}"** berhasil disimpan ke Database!`);
            }
            // Temp Voice Modals
            if (interaction.customId === 'temp_name_modal') {
                const newName = interaction.fields.getTextInputValue('new_name');
                const channel = interaction.member.voice.channel;
                if (channel) await channel.setName(newName);
                return interaction.reply({ content: `✅ Nama diubah jadi: **${newName}**`, ephemeral: true });
            }
            if (interaction.customId === 'temp_limit_modal') {
                const limit = parseInt(interaction.fields.getTextInputValue('new_limit'));
                const channel = interaction.member.voice.channel;
                if (channel && !isNaN(limit)) await channel.setUserLimit(limit);
                return interaction.reply({ content: `✅ Limit diubah jadi: **${limit}**`, ephemeral: true });
            }
            if (interaction.customId === 'modal_submit_report') {
                await interaction.deferReply({
                    ephemeral: true
                });

                const settings = await GuildModel.findOne({ guildId: interaction.guild.id });

                if (!settings || !settings.reportChannel) {
                    return interaction.editReply('❌ Sistem report belum di-setup oleh Admin. Gunakan `!setup`.');
                }

                const reportChannel = interaction.guild.channels.cache.get(settings.reportChannel);
                if (!reportChannel) return interaction.editReply('❌ Channel report tidak ditemukan (mungkin terhapus).');

                const title = interaction.fields.getTextInputValue('report_title');
                const desc = interaction.fields.getTextInputValue('report_desc');

                const reportEmbed = new EmbedBuilder()
                    .setTitle(`🚨 LAPORAN BARU: ${title}`)
                    .setColor('#FF0000')
                    .setThumbnail(interaction.user.displayAvatarURL())
                    .addFields({
                        name: '👤 Pelapor',
                        value: `${interaction.user} (\`${interaction.user.id}\`)`,
                        inline: true
                    }, {
                        name: '📅 Waktu',
                        value: `<t:${Math.floor(Date.now() / 1000)}:R>`,
                        inline: true
                    }, {
                        name: '📝 Isi Laporan',
                        value: desc
                    })
                    .setFooter({
                        text: 'Status: PENDING ⏳'
                    });

                const adminRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('btn_report_resolve').setLabel('Selesaikan').setEmoji('✅').setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId('btn_report_dismiss').setLabel('Tolak Laporan').setEmoji('🗑️').setStyle(ButtonStyle.Secondary)
                );

                await reportChannel.send({
                    content: '@here Laporan masuk!',
                    embeds: [reportEmbed],
                    components: [adminRow]
                });
                return interaction.editReply('✅ **Laporan terkirim!** Admin akan segera mengeceknya.');
            }
        }

        // --- 2. SELECT MENU USER (TEMP VOICE) ---
        if (interaction.isUserSelectMenu()) {
            const channel = interaction.member.voice.channel;

            // Cek DB
            const tempChannelData = await TempChannelModel.findOne({ channelId: channel?.id });

            if (!channel || !tempChannelData) return interaction.reply({ content: '❌ Kamu harus di Temp Voice.', ephemeral: true });

            const ownerId = tempChannelData.ownerId;
            if (interaction.user.id !== ownerId && !interaction.member.permissions.has(PermissionFlagsBits.Administrator)) return interaction.reply({ content: '❌ Kamu bukan owner room.', ephemeral: true });

            const targetUser = interaction.users.first();
            const targetMember = interaction.guild.members.cache.get(targetUser.id);

            if (interaction.customId === 'temp_trust_user') {
                await channel.permissionOverwrites.edit(targetUser.id, { Connect: true });
                return interaction.reply({ content: `✅ ${targetUser.username} diizinkan masuk.`, ephemeral: true });
            }
            if (interaction.customId === 'temp_block_user') {
                if (targetUser.id === OWNER_ID) return interaction.reply({ content: '🛑 Tidak bisa blokir Owner Bot!', ephemeral: true });
                await channel.permissionOverwrites.edit(targetUser.id, { Connect: false });
                if (targetMember && targetMember.voice.channelId === channel.id) targetMember.voice.disconnect();
                return interaction.reply({ content: `🚫 ${targetUser.username} diblokir.`, ephemeral: true });
            }
            if (interaction.customId === 'temp_kick_user') {
                if (targetUser.id === OWNER_ID) return interaction.reply({ content: '🛑 Tidak bisa kick Owner Bot!', ephemeral: true });
                if (targetMember && targetMember.voice.channelId === channel.id) {
                    await targetMember.voice.disconnect();
                    return interaction.reply({ content: `👟 ${targetUser.username} di-kick.`, ephemeral: true });
                }
                return interaction.reply({ content: '❌ User tidak ada di room.', ephemeral: true });
            }
            if (interaction.customId === 'temp_transfer_user') {
                // --- UPDATE MONGODB ---
                tempChannelData.ownerId = targetUser.id;
                await tempChannelData.save();
                // ----------------------

                return interaction.reply({ content: `👑 Owner room sekarang adalah **${targetUser.username}**`, ephemeral: true });
            }
        }

        if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;

        // --- 3. DEFER HANDLING ---
        const noDeferIds = [
            'pl_save', 'pl_load', 'pl_delete', 'song_remove', 'song_jump', 'show_history',
            'remove_select', 'jump_select', 'load_select', 'delete_select', 'theme_select',
            'temp_name', 'temp_limit', 'temp_trust_menu', 'temp_block_menu', 'temp_kick_menu', 'temp_transfer_menu',
            'pl_menu', 'open_theme',
            'radio_select',
            'mode_247',
            'vol_menu',
            'manage_song',
            'vol_up',
            'vol_down',
            'btn_open_report',
            'btn_report_resolve',
            'btn_report_dismiss',
            'btn_close_ticket',
            'btn_claim_ticket',
            'blacklist_select',
            'blacklist_remove_select'
        ];

        if (!noDeferIds.includes(interaction.customId) && !interaction.customId.startsWith('pl_select_')) {
            await interaction.deferUpdate().catch(() => { });
        }

        // --- 4. TEMP VOICE BUTTONS HANDLER ---
        if (interaction.customId.startsWith('temp_')) {
            const channel = interaction.member.voice.channel;

            const tempChannelData = await TempChannelModel.findOne({ channelId: channel?.id });
            // Cek apakah user ada di voice channel yang terdaftar sebagai temp
            if (!channel || !tempChannelData) return interaction.reply({ content: '❌ Kamu harus berada di Temp Voice Channel yang valid!', ephemeral: true });

            const ownerId = tempChannelData.ownerId;
            const isOwner = interaction.user.id === ownerId || interaction.member.permissions.has(PermissionFlagsBits.Administrator);

            // Handle CLAIM
            if (interaction.customId === 'temp_claim') {
                const ownerInChannel = channel.members.has(ownerId);
                if (ownerInChannel) return interaction.reply({ content: '❌ Owner masih ada di room!', ephemeral: true });

                // Update Owner di DB
                tempChannelData.ownerId = interaction.user.id;
                await tempChannelData.save();

                return interaction.reply({ content: '👑 Room berhasil di-claim!', ephemeral: true });
            }

            // Sisanya butuh akses Owner
            if (!isOwner) return interaction.followUp({ content: '❌ Hanya Owner Room yang bisa melakukan ini!', ephemeral: true });

            if (interaction.customId === 'temp_lock') {
                await channel.permissionOverwrites.edit(interaction.guild.id, { Connect: false });
                return interaction.followUp({ content: '🔒 Room dikunci.', ephemeral: true });
            }
            if (interaction.customId === 'temp_unlock') {
                await channel.permissionOverwrites.edit(interaction.guild.id, { Connect: null });
                return interaction.followUp({ content: '🔓 Room dibuka.', ephemeral: true });
            }
            if (interaction.customId === 'temp_hide') {
                await channel.permissionOverwrites.edit(interaction.guild.id, { ViewChannel: false });
                return interaction.followUp({ content: '👻 Room disembunyikan.', ephemeral: true });
            }
            if (interaction.customId === 'temp_show') {
                await channel.permissionOverwrites.edit(interaction.guild.id, { ViewChannel: null });
                return interaction.followUp({ content: '👁️ Room ditampilkan.', ephemeral: true });
            }
            if (interaction.customId === 'temp_delete') {
                await channel.delete();

                // --- UPDATE MONGODB ---
                await TempChannelModel.deleteOne({ channelId: channel.id });
                // ----------------------

                return;
            }

            // MODALS & MENUS TRIGGER
            if (interaction.customId === 'temp_name') {
                const modal = new ModalBuilder().setCustomId('temp_name_modal').setTitle('Ganti Nama Room');
                const input = new TextInputBuilder().setCustomId('new_name').setLabel("Nama Baru").setStyle(TextInputStyle.Short).setRequired(true);
                modal.addComponents(new ActionRowBuilder().addComponents(input));
                return interaction.showModal(modal);
            }
            if (interaction.customId === 'temp_limit') {
                const modal = new ModalBuilder().setCustomId('temp_limit_modal').setTitle('Atur Limit User');
                const input = new TextInputBuilder().setCustomId('new_limit').setLabel("Jumlah (0 = Unlimited)").setStyle(TextInputStyle.Short).setRequired(true);
                modal.addComponents(new ActionRowBuilder().addComponents(input));
                return interaction.showModal(modal);
            }
            // Trigger User Select Menu (Ephemeral Reply with Component)
            if (['temp_trust_menu', 'temp_block_menu', 'temp_kick_menu', 'temp_transfer_menu'].includes(interaction.customId)) {
                let actionId = interaction.customId.replace('_menu', '_user'); // e.g., temp_trust_user
                let placeholder = 'Pilih user...';
                if (actionId.includes('trust')) placeholder = 'Pilih user untuk diizinkan';
                if (actionId.includes('block')) placeholder = 'Pilih user untuk diblokir';

                const userSelect = new UserSelectMenuBuilder().setCustomId(actionId).setPlaceholder(placeholder).setMaxValues(1);
                const row = new ActionRowBuilder().addComponents(userSelect);
                return interaction.reply({ content: 'Pilih target:', components: [row], ephemeral: true });
            }
            return;
        }

        const player = kazagumo.players.get(interaction.guild.id);
        const allowedIds = [
            'pl_load', 'load_select', 'pl_delete', 'delete_select', 'show_history', 'theme_select', 'pl_menu',
            'open_theme', 'radio_select', 'vol_menu', 'manage_song',
            'btn_open_report',      // <-- PENTING: Agar tombol laporan bisa dipencet
            'btn_report_resolve',   // <-- PENTING: Agar admin bisa selesaikan laporan
            'btn_report_dismiss',
            'btn_close_ticket',
            'btn_claim_ticket',
            'blacklist_select',
            'blacklist_remove_select'
        ];

        // Jika tidak ada player DAN tombol yang ditekan tidak ada di daftar allowedIds, maka stop.
        if (!player && !allowedIds.includes(interaction.customId)) return;

        // --- HANDLER SELECT MENU ---
        if (interaction.isStringSelectMenu()) {
            if (interaction.customId === 'filter_select') {
                if (!isDJ(interaction, player)) return interaction.followUp({ content: '❌ Hanya DJ/Admin yang bisa ganti filter!', ephemeral: true });
                const filter = interaction.values[0];
                applyFilter(player, filter);
                player.filtersName = filter;
                updateDashboard(interaction.guild.id, player.paused ? 'paused' : 'playing');
            }
            else if (interaction.customId === 'theme_select') {
                const selectedTheme = interaction.values[0];

                // --- PERBAIKAN: SIMPAN TEMA KE MONGODB ---
                await GuildModel.findOneAndUpdate(
                    { guildId: interaction.guild.id },
                    { cardTheme: selectedTheme },
                    { upsert: true }
                );
                // -----------------------------------------

                await interaction.deferUpdate();
                updateDashboard(interaction.guild.id, player && player.paused ? 'paused' : 'playing');
                await interaction.followUp({ content: `🎨 Tema diubah ke **${selectedTheme.toUpperCase()}**`, ephemeral: true });
            }
            else if (interaction.customId === 'remove_select') {
                if (!isDJ(interaction, player)) return interaction.reply({ content: '❌ Hanya DJ/Admin yang bisa hapus lagu!', ephemeral: true });
                const index = parseInt(interaction.values[0]);
                if (!player.queue[index]) return interaction.update({ content: '❌ Lagu tidak valid.', components: [] });
                const trackToRemove = player.queue[index];
                player.queue.remove(index);
                await interaction.update({ content: `🗑️ Menghapus: **${trackToRemove.title}**`, components: [] });
                updateDashboard(interaction.guild.id, 'playing');
            }
            else if (interaction.customId === 'jump_select') {
                if (!isDJ(interaction, player)) return interaction.reply({ content: '❌ Hanya DJ/Admin yang bisa lompat lagu!', ephemeral: true });
                const index = parseInt(interaction.values[0]);
                if (!player.queue[index]) return interaction.update({ content: '❌ Lagu tidak valid.', components: [] });
                const targetTrack = player.queue[index];
                if (index > 0) player.queue.splice(0, index);
                player.skip();
                await interaction.update({ content: `⏭️ Melompat ke: **${targetTrack.title}**`, components: [] });
                updateDashboard(interaction.guild.id, 'playing');
            }
            else if (interaction.customId === 'load_select') {
                const playlistName = interaction.values[0];

                // --- UPDATE MONGODB ---
                const playlist = await PlaylistModel.findOne({ userId: interaction.user.id, name: playlistName });

                if (!playlist) return interaction.update({ content: '❌ Playlist tidak ditemukan.', components: [] });

                const uris = playlist.tracks;
                await interaction.update({ content: `⏳ Memuat playlist **${playlistName}** (${uris.length} lagu)...`, components: [] });

                let targetPlayer = kazagumo.players.get(interaction.guild.id);
                if (!targetPlayer) {
                    if (!interaction.member.voice.channel) return;
                    targetPlayer = await kazagumo.createPlayer({ guildId: interaction.guild.id, textId: interaction.channel.id, voiceId: interaction.member.voice.channel.id, volume: 100, deaf: true });
                    targetPlayer.data.set("history", []);
                }

                let count = 0;
                for (const uri of uris) {
                    const res = await kazagumo.search(uri, { requester: interaction.user });
                    if (res.tracks.length) { targetPlayer.queue.add(res.tracks[0]); count++; }
                }

                if (!targetPlayer.playing && !targetPlayer.paused) targetPlayer.play();
                updateDashboard(interaction.guild.id, 'playing');
                interaction.followUp({ content: `✅ Berhasil memuat ${count} lagu dari playlist **${playlistName}**!`, ephemeral: true });
            }
            else if (interaction.customId === 'delete_select') {
                const playlistName = interaction.values[0];

                // --- UPDATE MONGODB ---
                const result = await PlaylistModel.deleteOne({ userId: interaction.user.id, name: playlistName });

                if (result.deletedCount === 0) return interaction.update({ content: '❌ Playlist sudah tidak ada.', components: [] });

                await interaction.update({ content: `🗑️ Playlist **${playlistName}** berhasil dihapus permanen!`, components: [] });
            }
            else if (interaction.customId === 'radio_select') {
                console.log(`[DEBUG] Radio Request: ${interaction.values[0]}`);

                try {
                    await interaction.deferReply({
                        ephemeral: true
                    });
                } catch (err) {
                    return;
                }

                const radioType = interaction.values[0];
                let query = '';

                switch (radioType) {
                    // YOUTUBE LIVE
                    case 'radio_lofi':
                        query = 'https://www.youtube.com/watch?v=jfKfPfyJRdk'; // Lofi Girl Live
                        break;
                    case 'radio_gaming':
                        query = 'https://www.youtube.com/watch?v=4xDzrJKXOOY'; // NCS Arcade Live
                        break;
                    case 'radio_sleep':
                        query = 'https://www.youtube.com/watch?v=S_MOd40zlYU'; // Lofi Sleep Live
                        break;

                    // --- GROUP 2: SPOTIFY PLAYLIST (Charts) ---
                    case 'radio_indo':
                        query = 'https://open.spotify.com/playlist/37i9dQZF1DXa2EiKmMLhFD?si=3YywD_K6SjG8gnpDkbktpA'; // Hot Hits Indonesia
                        break;
                    case 'radio_kpop':
                        query = 'https://open.spotify.com/playlist/37i9dQZF1EQpesGsmIyqcW?si=iC9msAXbTmirNGWXarH5Ng'; // K-Pop ON!
                        break;
                }

                if (!player) {
                    try {
                        if (!interaction.member.voice.channel) return interaction.editReply({
                            content: '❌ Masuk voice channel dulu!'
                        });
                        player = await kazagumo.createPlayer({
                            guildId: interaction.guild.id,
                            textId: interaction.channel.id,
                            voiceId: interaction.member.voice.channel.id,
                            volume: 100,
                            deaf: true
                        });
                        player.data.set("history", []);
                    } catch (err) {
                        return interaction.editReply({
                            content: `❌ Gagal join voice: ${err.message}`
                        });
                    }
                }

                try {
                    // 1. SET FLAG "SEDANG LOADING RADIO" (PENTING!)
                    // Ini mencegah 'playerEnd' memanggil Autoplay GANGGA tadi
                    player.data.set("radioLoading", true);

                    // 2. Bersihkan Queue & Stop
                    player.queue.clear();
                    if (player.playing) player.shoukaku.stopTrack();

                    player.data.set("autoplay", true);

                    // 3. Search Link Radio
                    const res = await kazagumo.search(query, {
                        requester: interaction.user
                    });

                    if (res.tracks.length) {
                        if (res.type === 'PLAYLIST') {
                            const tracks = res.tracks.slice(0, 50);
                            for (const track of tracks) player.queue.add(track);
                            player.queue.shuffle();
                        } else {
                            player.queue.add(res.tracks[0]);
                        }

                        // 4. Play Radio
                        if (!player.playing && !player.paused) player.play();

                        // 5. MATIKAN FLAG LOADING (Agar Autoplay normal kembali nanti)
                        setTimeout(() => {
                            player.data.set("radioLoading", false);
                            updateDashboard(interaction.guild.id, 'playing');
                        }, 2000); // Delay 2 detik biar aman

                        await interaction.editReply({
                            content: `📡 **Radio Connected:** ${radioType.replace('radio_', '').toUpperCase()}`
                        });
                    } else {
                        // Jika gagal, matikan flag
                        player.data.set("radioLoading", false);
                        await interaction.editReply({
                            content: '❌ Gagal memuat stream/playlist.'
                        });
                    }
                } catch (e) {
                    console.error('[Radio Error]', e);
                    player.data.set("radioLoading", false);
                    await interaction.editReply({
                        content: `❌ Error Sistem: ${e.message}`
                    });
                }
            }
            else if (interaction.customId === 'blacklist_select') {
                // Cek apakah Owner (Security Check)
                if (interaction.user.id !== OWNER_ID) return interaction.reply({ content: '❌ Kamu bukan Owner!', ephemeral: true });

                const selectedId = interaction.values[0];
                const reason = "Melanggar Terms of Service (Auto-Selected)";

                await interaction.deferReply();

                // Simpan ke Blacklist DB
                await BlacklistModel.create({
                    guildId: selectedId,
                    reason: reason,
                    addedBy: interaction.user.tag
                });

                // Bot Keluar dari Server
                const targetGuild = client.guilds.cache.get(selectedId);
                let statusLeave = "Bot tidak ada di server tersebut.";
                let serverName = targetGuild ? targetGuild.name : selectedId;

                if (targetGuild) {
                    await targetGuild.leave().catch(() => { });
                    statusLeave = `✅ Bot berhasil keluar.`;
                }

                // Hapus Data Setup Lama (Opsional, biar bersih)
                await GuildModel.deleteOne({ guildId: selectedId });

                const successEmbed = new EmbedBuilder()
                    .setTitle('🔨 Executed via Menu')
                    .setColor('DarkRed')
                    .setDescription(`Server **${serverName}** (\`${selectedId}\`) berhasil di-blacklist.`)
                    .addFields({ name: '📉 Status', value: statusLeave })
                    .setTimestamp();

                await interaction.editReply({ content: '', components: [], embeds: [successEmbed] });
            }
            else if (interaction.customId === 'blacklist_remove_select') {
                // Security Check
                if (interaction.user.id !== OWNER_ID) return interaction.reply({ content: '❌ Kamu bukan Owner!', ephemeral: true });

                const selectedId = interaction.values[0];
                await interaction.deferReply();

                const result = await BlacklistModel.deleteOne({ guildId: selectedId });

                if (result.deletedCount > 0) {
                    const successEmbed = new EmbedBuilder()
                        .setTitle('🔓 Blacklist Removed')
                        .setColor('Green')
                        .setDescription(`Server ID \`${selectedId}\` telah dihapus dari blacklist.`)
                        .addFields({ name: 'Info', value: 'Server tersebut sekarang bisa mengundang bot dan melakukan setup kembali.' })
                        .setTimestamp();

                    await interaction.editReply({ content: '', components: [], embeds: [successEmbed] });
                } else {
                    await interaction.editReply({ content: '❌ Gagal menghapus (Mungkin ID sudah tidak ada).', components: [] });
                }
            }

            return;
        }
        // --- HANDLER REPORT SYSTEM ---

        // 1. Tombol Buka Modal Laporan
        if (interaction.customId === 'btn_open_report') {
            const modal = new ModalBuilder()
                .setCustomId('modal_submit_report')
                .setTitle('Formulir Laporan');

            const titleInput = new TextInputBuilder()
                .setCustomId('report_title')
                .setLabel("Subjek Laporan")
                .setPlaceholder("Contoh: Bug Musik / Member Toxic")
                .setStyle(TextInputStyle.Short)
                .setRequired(true);

            const descInput = new TextInputBuilder()
                .setCustomId('report_desc')
                .setLabel("Detail Masalah")
                .setPlaceholder("Jelaskan kronologi atau detail masalahnya...")
                .setStyle(TextInputStyle.Paragraph)
                .setRequired(true);

            modal.addComponents(new ActionRowBuilder().addComponents(titleInput), new ActionRowBuilder().addComponents(descInput));
            return interaction.showModal(modal);
        }


        // 3. Tombol Aksi Admin (Selesaikan / Tolak)
        if (['btn_report_resolve', 'btn_report_dismiss'].includes(interaction.customId)) {
            await interaction.deferUpdate();
            // Cek permission admin
            if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
                return interaction.reply({ content: '❌ Hanya Staff/Admin yang bisa memproses laporan.', ephemeral: true });
            }

            const isResolve = interaction.customId === 'btn_report_resolve';
            const originalEmbed = interaction.message.embeds[0];

            // --- 1. AMBIL DATA PELAPOR DARI EMBED ---
            // Format di embed: <@ID> (`ID`) -> Kita ambil ID di dalam kurung backtick
            const fieldPelapor = originalEmbed.fields.find(f => f.name === '👤 Pelapor');
            const reporterId = fieldPelapor ? fieldPelapor.value.match(/`(\d+)`/)?.[1] : null;
            const reportTitle = originalEmbed.title.replace('🚨 LAPORAN BARU: ', '');

            // --- 2. LOGIKA JIKA DITOLAK (DISMISS) ---
            if (!isResolve) {
                // Beritahu user via DM
                if (reporterId) {
                    try {
                        const user = await client.users.fetch(reporterId);
                        const dmEmbed = new EmbedBuilder()
                            .setTitle('❌ Laporan Ditolak')
                            .setDescription(`Halo, laporan Anda mengenai **"${reportTitle}"** telah ditinjau dan ditolak oleh Admin.`)
                            .addFields({ name: 'Admin', value: interaction.user.tag })
                            .setColor('Grey');
                        await user.send({ embeds: [dmEmbed] });
                    } catch (e) {
                        console.log('Gagal DM user (mungkin DM dikunci).');
                    }
                }
            }

            // --- 3. LOGIKA JIKA DITERIMA (RESOLVE) -> BUAT TICKET ---
            let ticketMsg = "";
            if (isResolve) {
                if (reporterId) {
                    try {
                        const user = await client.users.fetch(reporterId);

                        // Buat Channel Ticket Baru
                        const ticketChannel = await interaction.guild.channels.create({
                            name: `ticket-${user.username.substring(0, 10)}`,
                            type: ChannelType.GuildText,
                            parent: interaction.channel.parent, // Masukkan ke kategori yang sama dengan channel report
                            permissionOverwrites: [
                                { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] }, // Hidden public
                                { id: reporterId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }, // Allow pelapor
                                { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] } // Allow admin yang klik
                            ]
                        });

                        // Kirim Pesan Pembuka di Ticket
                        const ticketEmbed = new EmbedBuilder()
                            .setTitle(`🎫 Ticket: ${reportTitle}`)
                            .setDescription(`Halo <@${reporterId}>,\nLaporan Anda telah diterima. Channel ini dibuat untuk diskusi lebih lanjut dengan Admin.\n\n**Topik:** ${reportTitle}`)
                            .setColor('Green')
                            .setFooter({ text: 'Klik tombol di bawah untuk menutup ticket.' });

                        const ticketRow = new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setCustomId('btn_close_ticket').setLabel('Tutup & Arsip').setEmoji('🔒').setStyle(ButtonStyle.Danger),
                            new ButtonBuilder().setCustomId('btn_claim_ticket').setLabel('Claim Ticket').setEmoji('👮').setStyle(ButtonStyle.Primary)
                        );

                        await ticketChannel.send({ content: `<@${reporterId}> <@${interaction.user.id}>`, embeds: [ticketEmbed], components: [ticketRow] });

                        // Beritahu user via DM
                        try {
                            await user.send(`✅ Laporan diterima! Silakan cek ticket baru: ${ticketChannel}`);
                        } catch (e) { }

                        ticketMsg = ` | 🎫 Ticket: ${ticketChannel}`;
                    } catch (error) {
                        console.error("Gagal buat ticket:", error);
                        ticketMsg = " | ❌ Gagal membuat channel ticket.";
                    }
                }
            }

            // --- 4. UPDATE EMBED DI CHANNEL REPORT ---
            const newEmbed = new EmbedBuilder(originalEmbed.toJSON())
                .setColor(isResolve ? '#00FF00' : '#555555')
                .setFooter({ text: `Status: ${isResolve ? 'DISELESAIKAN (TICKET OPENED)' : 'DITOLAK'} oleh ${interaction.user.tag}` });

            const disabledRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('disabled_1').setLabel('Selesai').setStyle(ButtonStyle.Success).setDisabled(true),
                new ButtonBuilder().setCustomId('disabled_2').setLabel('Ditolak').setStyle(ButtonStyle.Secondary).setDisabled(true)
            );

            await interaction.editReply({ embeds: [newEmbed], components: [disabledRow] });
            if (ticketMsg) await interaction.followUp({ content: `Proses selesai.${ticketMsg}`, ephemeral: true });
        }

        // 4. HANDLER TUTUP TICKET (BARU)
        // --- 4. HANDLER CLAIM TICKET (BARU) ---
        if (interaction.customId === 'btn_claim_ticket') {
            if (!interaction.channel.name.startsWith('ticket-')) return interaction.reply({
                content: '❌ Ini bukan channel ticket.',
                ephemeral: true
            });

            // Cek apakah sudah di-claim
            const embed = interaction.message.embeds[0];
            if (embed.footer && embed.footer.text.includes('Handled by')) {
                return interaction.reply({
                    content: '❌ Ticket ini sudah diurus admin lain.',
                    ephemeral: true
                });
            }

            const newEmbed = new EmbedBuilder(embed.toJSON())
                .setColor('Gold')
                .setFooter({
                    text: `Handled by: ${interaction.user.tag}`,
                    iconURL: interaction.user.displayAvatarURL()
                });

            // Disable tombol claim
            const row = ActionRowBuilder.from(interaction.message.components[0]);
            row.components[1].setDisabled(true).setLabel(`Claimed by ${interaction.user.username}`);

            await interaction.message.edit({
                embeds: [newEmbed],
                components: [row]
            });
            await interaction.reply({
                content: `👮 **${interaction.user}** telah mengambil alih tiket ini.`
            });
        }

        // --- 5. HANDLER TUTUP TICKET + TRANSCRIPT (UPGRADE) ---
        if (interaction.customId === 'btn_close_ticket') {
            if (!interaction.channel.name.startsWith('ticket-')) return interaction.reply({
                content: '❌ Ini bukan channel ticket.',
                ephemeral: true
            });

            await interaction.reply('🔒 **Menyiapkan arsip percakapan...**');

            // 1. Ambil semua pesan di channel ini (Maks 100 terakhir)
            const messages = await interaction.channel.messages.fetch({
                limit: 100
            });
            const logContent = messages.reverse().map(m => {
                const time = new Date(m.createdTimestamp).toLocaleString('id-ID');
                return `[${time}] ${m.author.tag}: ${m.content || '[Gambar/Embed]'}`;
            }).join('\n');

            // 2. Buat File Buffer (File .txt virtual)
            const buffer = Buffer.from(logContent, 'utf-8');
            const attachment = new AttachmentBuilder(buffer, {
                name: `transcript-${interaction.channel.name}.txt`
            });

            // 3. Kirim ke Channel Report Log (Sebagai Arsip)
            const settings = await GuildModel.findOne({
                guildId: interaction.guild.id
            });

            if (settings && settings.reportChannel) {
                const reportCh = interaction.guild.channels.cache.get(settings.reportChannel);
                if (reportCh) {
                    const logEmbed = new EmbedBuilder()
                        .setTitle('📁 Ticket Archived')
                        .setDescription(`Ticket **${interaction.channel.name}** telah ditutup oleh ${interaction.user}.`)
                        .addFields({
                            name: 'Log Percakapan',
                            value: 'Unduh file di bawah untuk melihat riwayat chat.'
                        })
                        .setColor('Blue')
                        .setTimestamp();

                    await reportCh.send({
                        embeds: [logEmbed],
                        files: [attachment]
                    });
                }
            }

            // 4. Hapus Channel
            await interaction.channel.send('✅ Arsip tersimpan! Channel dihapus dalam 5 detik...');
            setTimeout(() => {
                interaction.channel.delete().catch(() => { });
            }, 5000);
        }
        // 1. TOMBOL THEME (Pengganti Menu Theme di Dashboard utama)
        if (interaction.customId === 'open_theme') {
            const themeMenu = new StringSelectMenuBuilder().setCustomId('theme_select').setPlaceholder(`🎨 Pilih Tema Music Card`).addOptions(
                new StringSelectMenuOptionBuilder().setLabel('Classic').setValue('classic').setEmoji('🖼️'),
                new StringSelectMenuOptionBuilder().setLabel('Classic Pro').setValue('classic_pro').setEmoji('✨'),
                new StringSelectMenuOptionBuilder().setLabel('Dynamic').setValue('dynamic').setEmoji('🌈')
            );
            return interaction.reply({ content: 'Pilih tampilan kartu musik:', components: [new ActionRowBuilder().addComponents(themeMenu)], ephemeral: true });
        }

        // 2. TOMBOL 24/7 MODE
        if (interaction.customId === 'mode_247') {
            // 1. KUNCI UTAMA: Defer Reply dulu (bukan Update) agar tidak error InteractionNotReplied
            await interaction.deferReply({
                ephemeral: true
            });

            if (!isDJ(interaction, player)) return interaction.editReply({
                content: '❌ Hanya DJ yang bisa atur 24/7!'
            });

            // Init player jika belum ada
            if (!player) {
                if (!interaction.member.voice.channel) return interaction.editReply({
                    content: '❌ Masuk voice channel dulu!'
                });
                player = await kazagumo.createPlayer({
                    guildId: interaction.guild.id,
                    textId: interaction.channel.id,
                    voiceId: interaction.member.voice.channel.id,
                    volume: 100,
                    deaf: true
                });
            }

            const currentMode = player.data.get("247") || false;
            player.data.set("247", !currentMode);

            updateDashboard(interaction.guild.id, player.playing ? 'playing' : 'idle');

            // Gunakan editReply karena sudah di-defer di awal
            await interaction.editReply({
                content: `🛡️ Mode 24/7: **${!currentMode ? 'AKTIF (Bot tidak akan keluar)' : 'MATI (Auto-leave 5 menit)'}**`
            });
            return;
        }

        // 1. VOLUME MENU (TOMBOL VOLUME BARU)
        if (interaction.customId === 'vol_menu') {
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('vol_down').setEmoji('🔉').setLabel('-10%').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('vol_up').setEmoji('🔊').setLabel('+10%').setStyle(ButtonStyle.Secondary)
            );
            return interaction.reply({
                content: `🔊 **Volume Kontrol**\nVolume saat ini: **${player.volume}%**`,
                components: [row],
                ephemeral: true
            });
        }

        // Handler Aksi Vol Up / Vol Down
        if (interaction.customId === 'vol_up' || interaction.customId === 'vol_down') {
            const change = interaction.customId === 'vol_up' ? 10 : -10;
            const newVol = Math.max(0, Math.min(200, player.volume + change));
            player.setVolume(newVol);

            // Update dashboard utama agar angka volume berubah
            updateDashboard(interaction.guild.id, player.paused ? 'paused' : 'playing');

            // Update pesan ephemeral (tombol volume) agar user tau angka barunya
            await interaction.update({
                content: `🔊 **Volume Kontrol**\nVolume diubah ke: **${newVol}%**`
            });
            return;
        }

        // 2. MANAGE SONG (GABUNGAN JUMP & DELETE)
        if (interaction.customId === 'manage_song') {
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('song_remove').setLabel('Delete Specific Song').setEmoji('🗑️').setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId('song_jump').setLabel('Jump to Song').setEmoji('⤵️').setStyle(ButtonStyle.Primary)
            );
            return interaction.reply({ content: '🛠️ **Manage Queue**\nPilih aksi untuk antrian lagu:', components: [row], ephemeral: true });
        }


        // 1. PLAYLIST MENU (Pengganti 3 tombol yang memakan tempat)
        if (interaction.customId === 'pl_menu') {
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('pl_save').setLabel('Save Queue').setEmoji('💾').setStyle(ButtonStyle.Success).setDisabled(!player || player.queue.length === 0),
                new ButtonBuilder().setCustomId('pl_load').setLabel('Load Playlist').setEmoji('📂').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId('pl_delete').setLabel('Delete Playlist').setEmoji('🗑️').setStyle(ButtonStyle.Danger)
            );
            return interaction.reply({
                content: '📂 **Playlist Manager**\nPilih aksi yang diinginkan:',
                components: [row],
                ephemeral: true
            });
        }

        // 2. SEEK BUTTONS
        if (interaction.customId === 'seek_rw' || interaction.customId === 'seek_ff') {
            if (!isDJ(interaction, player)) return interaction.followUp({
                content: '❌ Hanya DJ yang bisa seek!',
                ephemeral: true
            });
            if (!player || !player.queue.current) return interaction.followUp({
                content: '❌ Tidak ada lagu.',
                ephemeral: true
            });

            const position = player.position;
            const duration = player.queue.current.length;
            let newPos = position;

            if (interaction.customId === 'seek_rw') newPos = position - 10000; // Mundur 10 detik
            if (interaction.customId === 'seek_ff') newPos = position + 10000; // Maju 10 detik

            // Validasi agar tidak kurang dari 0 atau lebih dari durasi
            if (newPos < 0) newPos = 0;
            if (newPos > duration) newPos = duration;

            player.shoukaku.seekTo(newPos);
            updateDashboard(interaction.guild.id, player.paused ? 'paused' : 'playing');
            // Karena seek butuh waktu update visual, kita defer update
            await interaction.followUp({
                content: `${interaction.customId === 'seek_ff' ? '⏩' : '⏪'} Seeked to ${formatSeconds(newPos / 1000)}`,
                ephemeral: true
            });
            return;
        }

        // --- HANDLER BUTTONS ---
        if (interaction.customId === 'pl_save') {
            const modal = new ModalBuilder().setCustomId('pl_save_modal').setTitle('Simpan Playlist');
            const nameInput = new TextInputBuilder().setCustomId('pl_name_input').setLabel("Nama Playlist").setStyle(TextInputStyle.Short).setPlaceholder("Contoh: Lagu Galau 2024").setRequired(true);
            modal.addComponents(new ActionRowBuilder().addComponents(nameInput));
            await interaction.showModal(modal);
            return;
        }
        else if (interaction.customId === 'pl_load') {
            // --- UPDATE MONGODB ---
            // Ambil semua playlist milik user ini
            const playlists = await PlaylistModel.find({ userId: interaction.user.id });

            if (playlists.length === 0) return interaction.reply({ content: '❌ Kamu belum punya playlist tersimpan.', ephemeral: true });

            const menu = new StringSelectMenuBuilder().setCustomId('load_select').setPlaceholder('Pilih Playlist untuk Dimuat');

            // Loop data dari MongoDB
            playlists.slice(0, 25).forEach(pl => {
                menu.addOptions(new StringSelectMenuOptionBuilder()
                    .setLabel(pl.name)
                    .setValue(pl.name)
                    .setDescription(`${pl.tracks.length} lagu`)
                    .setEmoji('🎵')
                );
            });

            const row = new ActionRowBuilder().addComponents(menu);
            await interaction.reply({ content: '📂 Pilih playlist kamu:', components: [row], ephemeral: true });
            return;
        }
        else if (interaction.customId === 'pl_delete') {
            // --- UPDATE MONGODB ---
            const playlists = await PlaylistModel.find({ userId: interaction.user.id });

            if (playlists.length === 0) return interaction.reply({ content: '❌ Kamu belum punya playlist untuk dihapus.', ephemeral: true });

            const menu = new StringSelectMenuBuilder().setCustomId('delete_select').setPlaceholder('Pilih Playlist untuk Dihapus');

            playlists.slice(0, 25).forEach(pl => {
                menu.addOptions(new StringSelectMenuOptionBuilder()
                    .setLabel(pl.name)
                    .setValue(pl.name)
                    .setEmoji('🗑️')
                );
            });

            const row = new ActionRowBuilder().addComponents(menu);
            await interaction.reply({ content: '🗑️ Pilih playlist yang ingin dihapus permanen:', components: [row], ephemeral: true });
            return;
        }
        else if (interaction.customId === 'song_remove') {
            if (player.queue.length === 0) return interaction.reply({ content: '❌ Antrian kosong.', ephemeral: true });
            const menu = new StringSelectMenuBuilder().setCustomId('remove_select').setPlaceholder('Pilih lagu untuk dihapus');
            player.queue.slice(0, 25).forEach((track, i) => {
                const label = `${i + 1}. ${track.title}`.substring(0, 100);
                menu.addOptions(new StringSelectMenuOptionBuilder().setLabel(label).setValue(i.toString()).setEmoji('🗑️'));
            });
            const row = new ActionRowBuilder().addComponents(menu);
            await interaction.reply({ content: '🗑️ Pilih lagu yang ingin dibuang:', components: [row], ephemeral: true });
            return;
        }
        else if (interaction.customId === 'song_jump') {
            if (player.queue.length === 0) return interaction.reply({ content: '❌ Antrian kosong.', ephemeral: true });
            const menu = new StringSelectMenuBuilder().setCustomId('jump_select').setPlaceholder('Pilih lagu untuk dilompat');
            player.queue.slice(0, 25).forEach((track, i) => {
                const label = `${i + 1}. ${track.title}`.substring(0, 100);
                menu.addOptions(new StringSelectMenuOptionBuilder().setLabel(label).setValue(i.toString()).setEmoji('⏭️'));
            });
            const row = new ActionRowBuilder().addComponents(menu);
            await interaction.reply({ content: '⏭️ Pilih lagu untuk langsung diputar:', components: [row], ephemeral: true });
            return;
        }
        else if (interaction.customId === 'show_history') {
            if (!player) return interaction.reply({ content: '❌ Tidak ada player aktif.', ephemeral: true });
            const history = player.data.get("history") || [];
            if (history.length === 0) return interaction.reply({ content: '📜 Riwayat lagu kosong.', ephemeral: true });
            const historyDesc = history.map((track, i) => `**${i + 1}.** [${track.title}](${track.uri})`).join('\n');
            const historyEmbed = new EmbedBuilder().setTitle('📜 Riwayat Lagu (Terakhir 20)').setDescription(historyDesc.substring(0, 4000)).setColor('Blue').setFooter({ text: 'Daftar ini akan hilang jika bot restart.' });
            await interaction.reply({ embeds: [historyEmbed], ephemeral: true });
            return;
        }

        // PLAYER CONTROLS
        switch (interaction.customId) {
            case 'pause':
                if (!isDJ(interaction, player)) return interaction.followUp({ content: '❌ Hanya DJ yang bisa pause!', ephemeral: true });
                player.pause(true);
                updateDashboard(interaction.guild.id, 'paused');
                break;
            case 'resume':
                if (!isDJ(interaction, player)) return interaction.followUp({ content: '❌ Hanya DJ yang bisa resume!', ephemeral: true });
                player.pause(false);
                updateDashboard(interaction.guild.id, 'playing');
                break;
            case 'skip':
                if (!isDJ(interaction, player)) return interaction.followUp({ content: '❌ Hanya DJ (Requester/Admin) yang bisa skip!', ephemeral: true });

                // LOGIKA TAMBAHAN: Jika antrian habis dan Autoplay ON
                const isAutoplayOn = player.data.get("autoplay");
                const isQueueEmpty = player.queue.length === 0;

                player.skip();

                if (isQueueEmpty && isAutoplayOn) {
                    await interaction.followUp({ content: '⏭️ Skipped! Mencari lagu radio...', ephemeral: true });
                    // Kita biarkan event 'playerEnd' yang memanggil handleAutoplay, 
                    // tapi pesan di atas memberi tahu user bahwa bot sedang berpikir.
                } else {
                    await interaction.followUp({ content: '⏭️ Skipped!', ephemeral: true });
                }
                break;
            case 'stop':
                if (!isDJ(interaction, player)) return interaction.followUp({ content: '❌ Hanya DJ yang bisa stop!', ephemeral: true });
                player.destroy();
                updateDashboard(interaction.guild.id, 'idle');
                cleanTempDashboard(interaction.guild.id);
                break;
            case 'loop':
                if (!isDJ(interaction, player)) return interaction.followUp({ content: '❌ Hanya DJ yang bisa loop!', ephemeral: true });
                const currentLoop = player.loop;
                if (currentLoop === 'none') player.setLoop('queue');
                else if (currentLoop === 'queue') player.setLoop('track');
                else player.setLoop('none');
                interaction.followUp({ content: `🔁 Loop Mode: **${player.loop.toUpperCase()}**`, ephemeral: true });
                updateDashboard(interaction.guild.id, player.paused ? 'paused' : 'playing');
                break;
            case 'shuffle':
                if (!isDJ(interaction, player)) return interaction.followUp({ content: '❌ Hanya DJ yang bisa shuffle!', ephemeral: true });
                player.queue.shuffle();
                interaction.followUp({ content: '🔀 Antrian diacak!', ephemeral: true });
                updateDashboard(interaction.guild.id, player.paused ? 'paused' : 'playing');
                break;
            case 'vol_up':
            case 'vol_down':
                const change = interaction.customId === 'vol_up' ? 10 : -10;
                const newVol = Math.max(0, Math.min(200, player.volume + change));
                player.setVolume(newVol);
                updateDashboard(interaction.guild.id, player.paused ? 'paused' : 'playing');
                break;
            case 'autoplay':
                if (!isDJ(interaction, player)) return interaction.followUp({ content: '❌ Hanya DJ yang bisa atur Radio Mode!', ephemeral: true });
                const currentAuto = player.data.get("autoplay") || false;
                player.data.set("autoplay", !currentAuto);
                if (!currentAuto && player.queue.length === 0) handleAutoplay(player);
                updateDashboard(interaction.guild.id, player.paused ? 'paused' : 'playing');
                await interaction.followUp({ content: `♾️ Radio Mode: **${!currentAuto ? 'ON' : 'OFF'}**`, ephemeral: true });
                break;
            case 'lyrics':
                const currentTrack = player.queue.current;
                if (!currentTrack) return interaction.followUp({ content: '❌ Tidak ada lagu.', ephemeral: true });
                const loadingInfo = await interaction.followUp({ content: '🔍 Mencari lirik di Genius...', ephemeral: true });
                const lyrics = await getLyricsFromGenius(currentTrack);
                if (lyrics) {
                    const lyricsShow = lyrics.length > 4000 ? lyrics.substring(0, 4000) + '...' : lyrics;
                    const lyricsEmbed = new EmbedBuilder().setTitle(`📜 Lirik: ${currentTrack.title}`).setDescription(lyricsShow).setColor('Blue').setFooter({ text: 'Powered by Genius' });
                    await interaction.editReply({ content: '', embeds: [lyricsEmbed] });
                } else {
                    await interaction.editReply({ content: '❌ Lirik tidak ditemukan.' });
                }
                break;
        }
    });

    await client.login(token);
}

// ... (Handle Setup, Resetup, AI, Music Request sama seperti sebelumnya)
// --- SETUP COMMAND ---
async function handleSetup(message) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
        return message.reply('❌ Perlu izin Administrator.');
    }
    const guild = message.guild;
    const statusMsg = await message.reply('⏳ Setup dimulai...');

    try {
        const category = await guild.channels.create({ name: '「 ✦ 𝗘𝗺𝗽𝘁𝘆 𝗕𝗼𝘁 ✦ 」', type: ChannelType.GuildCategory });

        // Music System Channels
        const aiCh = await guild.channels.create({ name: '💬 ᵎ!ᵎ 𝗔𝗜 𝗖𝗵𝗮𝘁', type: ChannelType.GuildText, parent: category.id });
        const musicCh = await guild.channels.create({ name: '🎵 ᵎ!ᵎ 𝗥𝗲𝗾𝘂𝗲𝘀𝘁 𝗠𝘂𝘀𝗶𝗰', type: ChannelType.GuildText, parent: category.id });

        // FITUR BARU: Report Channel (Hanya bisa dilihat Admin/Mod)
        const reportCh = await guild.channels.create({
            name: '🚨 ᵎ!ᵎ 𝗥𝗲𝗽𝗼𝗿𝘁 𝗟𝗼𝗴',
            type: ChannelType.GuildText,
            parent: category.id,
            permissionOverwrites: [{
                id: guild.id,
                deny: [PermissionFlagsBits.ViewChannel]
            } // Hidden for public
            ]
        });

        // Temp Voice System Channels
        const tempCategory = await guild.channels.create({ name: '「 ✦ 𝗧𝗲𝗺𝗽𝗼𝗿𝗮𝗿𝘆 𝗩𝗼𝗶𝗰𝗲 ✦ 」', type: ChannelType.GuildCategory });
        const interfaceCh = await guild.channels.create({
            name: '⚙️ ᵎ!ᵎ 𝗦𝗲𝘁𝘁𝗶𝗻𝗴 𝗩𝗼𝗶𝗰𝗲',
            type: ChannelType.GuildText,
            parent: tempCategory.id
        });
        const j2cCh = await guild.channels.create({
            name: '➕ ᵎ!ᵎ 𝗖𝗿𝗲𝗮𝘁𝗲 𝗩𝗼𝗶𝗰𝗲',
            type: ChannelType.GuildVoice,
            parent: tempCategory.id,
            userLimit: 0
        });

        // Setup Music Dashboard
        const dashboardData = generateDashboard('idle');
        const dashboardMsg = await musicCh.send(dashboardData);

        // Setup Voice Interface
        const voiceData = generateVoiceInterface();
        await interfaceCh.send(voiceData);

        await GuildModel.findOneAndUpdate(
            { guildId: guild.id },
            {
                guildName: guild.name,
                aiChannel: aiCh.id,
                musicChannel: musicCh.id,
                reportChannel: reportCh.id,
                dashboardId: dashboardMsg.id,
                cardTheme: 'classic',
                j2cChannel: j2cCh.id,
                interfaceChannel: interfaceCh.id
            },
            { upsert: true, new: true }
        );
        statusMsg.edit(`✅ Setup selesai!\n🎵 Musik: ${musicCh}\n🔊 Voice: ${j2cCh} & ${interfaceCh}`);
    } catch (error) {
        console.error(error);
        statusMsg.edit('❌ Gagal membuat channel. Pastikan bot punya izin "Manage Channels".');
    }
}

// --- RESETUP COMMAND ---
async function handleResetup(message) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply('❌ Perlu izin Administrator.');
    const guildId = message.guild.id;

    // --- PERBAIKAN: BACA DARI DB ---
    const settings = await GuildModel.findOne({ guildId: guildId });
    const statusMsg = await message.reply('⏳ Menghapus channel dan setup lama...');

    if (settings) {
        try {
            // Delete Music Channels
            if (settings.musicChannel) {
                const musicCh = message.guild.channels.cache.get(settings.musicChannel);
                if (musicCh) await musicCh.delete().catch(e => { });
            }
            if (settings.aiChannel) {
                const aiCh = message.guild.channels.cache.get(settings.aiChannel);
                if (aiCh) await aiCh.delete().catch(e => { });
            }
            if (settings.reportChannel) {
                const reportCh = message.guild.channels.cache.get(settings.reportChannel);
                if (reportCh) await reportCh.delete().catch(e => { });
            }

            // Delete Voice Channels
            if (settings.j2cChannel) {
                const j2cCh = message.guild.channels.cache.get(settings.j2cChannel);
                if (j2cCh) {
                    if (j2cCh.parentId) {
                        const cat = message.guild.channels.cache.get(j2cCh.parentId);
                        if (cat) await cat.delete().catch(e => { });
                    }
                    await j2cCh.delete().catch(e => { });
                }
            }
            if (settings.interfaceChannel) {
                const interfaceCh = message.guild.channels.cache.get(settings.interfaceChannel);
                if (interfaceCh) await interfaceCh.delete().catch(e => { });
            }

        } catch (e) { }

        // Hapus data dari DB
        await GuildModel.deleteOne({ guildId: guildId });
    }
    await statusMsg.edit('✅ Data lama dibersihkan. Membuat ulang...');
    await handleSetup(message);
}

const aiMemory = new Map();

// --- AI HANDLER ---
async function handleAI(message, query) {
    if (!query) return;
    const channelId = message.channel.id;

    // Reset Memory
    if (query.toLowerCase() === 'reset' || query.toLowerCase() === 'lupa') {
        aiMemory.delete(channelId);
        return message.reply('🧠 **Ingatan dihapus!** Mari kita mulai percakapan baru.');
    }

    await message.channel.sendTyping();

    try {
        const now = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });

        // --- SYSTEM PROMPT (DIPERBARUI AGAR TIDAK SPAM LAGU) ---
        const systemPrompt = `
        Kamu adalah "EmptyBot", asisten AI Discord yang asik, gaul, dan peka.
        
        Instruksi Utama:
        1. Jawablah chat user dengan bahasa sehari-hari yang santai.
        2. JANGAN selalu memutar lagu.
        3. HANYA berikan rekomendasi lagu jika:
           - User secara EKSPLISIT memintanya (misal: "saran lagu dong", "lagu yang cocok buat...").
           - User sedang CURHAT emosional (sedih, patah hati, jatuh cinta, marah) dan butuh hiburan.
        
        Cara Merekomendasikan Lagu:
        - Jika (dan hanya jika) memenuhi kriteria di atas, tulis judul lagu di AWAL balasanmu dengan format persis: [SONG: Judul Lagu - Artis].
        - Contoh: [SONG: Sial - Mahalini] Duh, sabar ya kak...
        - Jika obrolan biasa, JANGAN tulis tag [SONG] sama sekali.

        Konteks: User=${message.author.username}, Waktu=${now}.
        `;

        let conversationLog = aiMemory.get(channelId) || [];
        const messagesToSend = [{ role: 'system', content: systemPrompt }, ...conversationLog, { role: 'user', content: query }];

        // Request ke AI
        const chatCompletion = await groq.chat.completions.create({
            messages: messagesToSend,
            model: 'openai/gpt-oss-20b', // Model ini cukup patuh instruksi
            temperature: 0.7,
            max_tokens: 1024
        });

        const fullReply = chatCompletion.choices[0]?.message?.content || 'Maaf, aku lagi nge-blank.';

        // --- LOGIKA DETEKSI LAGU ---
        // Mencari apakah AI menyarankan lagu dengan format [SONG: ...]
        const songMatch = fullReply.match(/\[SONG: (.*?)\]/);

        let replyText = fullReply;
        let songTitle = null;

        if (songMatch) {
            songTitle = songMatch[1]; // Ambil judul lagu
            replyText = fullReply.replace(songMatch[0], '').trim(); // Hapus tag [SONG] agar chat bersih
        }

        // Simpan ke memori (Simpan full reply agar AI ingat dia pernah saranin lagu)
        conversationLog.push({ role: 'user', content: query });
        conversationLog.push({ role: 'assistant', content: fullReply });
        if (conversationLog.length > 20) conversationLog = conversationLog.slice(-20);
        aiMemory.set(channelId, conversationLog);

        // Kirim Balasan Chat
        if (replyText.length > 2000) await message.reply(replyText.substring(0, 2000) + '...');
        else await message.reply(replyText);

        // --- EKSEKUSI MUSIK (HANYA JIKA ADA TAG) ---
        if (songTitle && message.member.voice.channel) {
            // Cek player, buat jika belum ada
            let player = kazagumo.players.get(message.guild.id);
            if (!player) {
                player = await kazagumo.createPlayer({
                    guildId: message.guild.id,
                    textId: message.channel.id,
                    voiceId: message.member.voice.channel.id,
                    volume: 100,
                    deaf: true
                });
                player.data.set("history", []);
            }

            // Info visual bahwa AI memutarkan lagu
            const tempMsgRef = await message.channel.send(`🎵 **AI Mood Pick:** Memutarkan *${songTitle}* sesuai suasanamu...`);

            // Search & Play
            const result = await kazagumo.search(songTitle, { requester: message.author }); // Prioritas Spotify biar akurat
            if (result.tracks.length) {
                player.queue.add(result.tracks[0]);
                if (!player.playing && !player.paused) player.play();

                // Update dashboard jika sedang idle
                updateDashboard(message.guild.id, 'playing');

                // Hapus pesan info setelah 5 detik
                setTimeout(() => tempMsgRef.delete().catch(() => { }), 5000);
            }
        }

    } catch (error) {
        // Jangan hapus memori jika cuma error API sesaat, tapi kalau error fatal baru hapus
        console.error("AI Error:", error);
        message.reply(`😵 **Otakku Error:** ${error.message}.`);
    }
}

async function handleMusicRequest(message, query, engine = 'youtube') {
    if (!message.member.voice.channel) return tempMsg(message.channel, `❌ <@${message.author.id}>, Masuk Voice Channel dulu!`);
    let player = kazagumo.players.get(message.guild.id);
    if (!player) {
        player = await kazagumo.createPlayer({ guildId: message.guild.id, textId: message.channel.id, voiceId: message.member.voice.channel.id, volume: 100, deaf: true });
        player.data.set("autoplay", false);
        player.data.set("history", []); // INIT HISTORY HERE
    }
    const loadingMsg = await message.channel.send({ content: `🔎 **Searching:** ${query}...` });
    try {
        const result = await kazagumo.search(query, { requester: message.author, engine: engine });

        if (!result.tracks.length) {
            await loadingMsg.delete().catch(() => { });
            return tempMsg(message.channel, "❌ Lagu tidak ditemukan.");
        }
        if (result.type === "PLAYLIST") {
            for (const track of result.tracks) player.queue.add(track);
            await loadingMsg.delete().catch(() => { });
            tempMsg(message.channel, `✅ Menambahkan Playlist: **${result.playlistName}** (${result.tracks.length} lagu)`);
        } else {
            const track = result.tracks[0];
            player.queue.add(track);
            await loadingMsg.delete().catch(() => { });
            tempMsg(message.channel, `✅ Menambahkan: **${track.title}**`);
        }
        if (!player.playing && !player.paused) player.play();
        if (player.playing) updateDashboard(message.guild.id, 'playing');
    } catch (err) {
        console.error(err);
        await loadingMsg.delete().catch(() => { });
        tempMsg(message.channel, "❌ Error saat mencari lagu.");
    }
}

function applyFilter(player, filterType) {
    player.shoukaku.clearFilters();
    switch (filterType) {
        case 'normal': break;
        case 'equalizer': player.shoukaku.setFilters({ equalizer: [{ band: 0, gain: 0.25 }, { band: 1, gain: 0.20 }, { band: 2, gain: 0.15 }, { band: 3, gain: 0.10 }, { band: 4, gain: 0.05 }] }); break;
        case 'karaoke': player.shoukaku.setFilters({ karaoke: { level: 1.0, monoLevel: 1.0, filterBand: 220.0, filterWidth: 100.0 } }); break;
        case 'timescale': player.shoukaku.setFilters({ timescale: { speed: 1.25, pitch: 1.25, rate: 1.0 } }); break;
        case 'vaporwave': player.shoukaku.setFilters({ timescale: { speed: 0.85, pitch: 0.85, rate: 1.0 } }); break;
        case 'tremolo': player.shoukaku.setFilters({ tremolo: { frequency: 2.0, depth: 0.5 } }); break;
        case 'vibrato': player.shoukaku.setFilters({ vibrato: { frequency: 2.0, depth: 0.5 } }); break;
        case 'distortion': player.shoukaku.setFilters({ distortion: { sinOffset: 0, sinScale: 1, cosOffset: 0, cosScale: 1, tanOffset: 0, tanScale: 1, offset: 0, scale: 1 } }); break;
        case 'rotation': player.shoukaku.setFilters({ rotation: { rotationHz: 0.2 } }); break;
        case 'channelMix': player.shoukaku.setFilters({ channelMix: { leftToLeft: 0.5, leftToRight: 0.5, rightToLeft: 0.5, rightToRight: 0.5 } }); break;
        case 'lowPass': player.shoukaku.setFilters({ lowPass: { smoothing: 20.0 } }); break;
    }
}

module.exports = { startDiscordBot };