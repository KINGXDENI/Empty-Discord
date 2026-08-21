const { 
    EmbedBuilder, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    StringSelectMenuBuilder, 
    StringSelectMenuOptionBuilder, 
    AttachmentBuilder,
    ActivityType 
} = require('discord.js');
const getColors = require('get-image-colors'); 
const { Classic, ClassicPro, Dynamic } = require("sylphacard");

// Import Database Schemas (Pastikan path folder benar)
const GuildModel = require('../schemas/Guild');
const TempDashboardModel = require('../schemas/TempDashboard');

// --- HELPER: FORMAT WAKTU ---
const formatSeconds = (seconds) => {
    if (isNaN(seconds)) return "0:00";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
};

// --- HELPER: GENERATE MUSIC CARD ---
async function generateMusicCard(song, currentTimeSec = 0, theme = 'classic') {
    try {
        const durationSec = song.duration || 0;
        const progress = durationSec > 0 ? Math.min(100, Math.round((currentTimeSec / durationSec) * 100)) : 0;
        const thumbnail = song.thumbnail || 'https://i.imgur.com/7J6x5Wn.png';
        let bgHex = '#070707', accentHex = '#FF7A00', textHex = '#FFFFFF';
        
        try {
            const colors = await getColors(thumbnail);
            bgHex = colors[0].darken(2).hex(); 
            accentHex = colors[0].brighten(1.5).hex(); 
            if (colors.length > 1) textHex = colors[1].brighten(2).hex();
        } catch (err) {}

        const songTitle = song.name || song.title || 'Unknown Track';
        const artistName = song.uploader?.name || song.author || 'Unknown Artist';

        const params = { 
            thumbnailImage: thumbnail, 
            backgroundColor: bgHex, 
            progress: progress, 
            progressColor: accentHex, 
            progressBarColor: '#505050', 
            name: songTitle.substring(0, 30), 
            nameColor: accentHex, 
            author: artistName.substring(0, 20), 
            authorColor: textHex, 
            startTime: formatSeconds(currentTimeSec), 
            endTime: formatSeconds(durationSec), 
            timeColor: accentHex 
        };

        if (theme === 'classic_pro') return await ClassicPro(params); 
        if (theme === 'dynamic') return await Dynamic(params);
        return await Classic(params);
    } catch (err) { return null; }
}

// --- HELPER: GENERATE DASHBOARD EMBED ---
const generateDashboard = (client, status, queue = null, cardTheme = 'classic') => {
    const isPlaying = status === 'playing' || status === 'paused';
    const embed = new EmbedBuilder();
    const currentSong = queue && queue.songs && queue.songs.length > 0 ? queue.songs[0] : null;
    const isAutoplay = queue ? !!queue.autoplay : false;
    const is247 = queue ? !!queue.data?.['247'] : false;

    const COLOR_PLAYING = '#1DB954';
    const COLOR_PAUSED = '#F1C40F';
    const COLOR_IDLE = '#2B2D31';

    if (isPlaying && currentSong) {
        let sourceIcon = currentSong.source === 'youtube' ? '🔴 YouTube' : (currentSong.source === 'spotify' ? '🟢 Spotify' : (currentSong.source === 'soundcloud' ? '🟠 SoundCloud' : '🎵 Music'));
        
        embed.setAuthor({
            name: 'NOW PLAYING',
            iconURL: 'https://i.gifer.com/7d20.gif'
        });
        embed.setColor(status === 'paused' ? COLOR_PAUSED : COLOR_PLAYING);
        embed.setDescription(`## [${currentSong.name}](${currentSong.url})`);
        embed.setImage('attachment://musicard.png');
        
        const djText = currentSong.user ? (currentSong.user.id === client.user.id ? '🤖 Auto' : `<@${currentSong.user.id}>`) : 'Unknown';
        
        embed.addFields({
                name: '👤 Requester',
                value: djText,
                inline: true
            }, {
                name: '⌛ Duration',
                value: `\`${formatSeconds(queue.currentTime)} / ${formatSeconds(currentSong.duration)}\``,
                inline: true
            }, {
                name: '🔊 Volume',
                value: `\`${queue.volume}%\``,
                inline: true
            }, 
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
        const nextSong = queue.songs.length > 1 ? queue.songs[1].name : (isAutoplay ? "📻 Radio Mode" : "End of Queue");
        const repeatModeText = queue.repeatMode === 1 ? 'SONG' : (queue.repeatMode === 2 ? 'QUEUE' : 'OFF');
        
        embed.setFooter({
            text: `Queue: ${Math.max(0, queue.songs.length - 1)} | Loop: ${repeatModeText} | Next: ${nextSong.substring(0, 30)}...`,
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
    const controlRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(status === 'paused' ? 'resume' : 'pause').setEmoji(status === 'paused' ? '▶️' : '⏸️').setStyle(status === 'paused' ? ButtonStyle.Success : ButtonStyle.Secondary).setDisabled(!isPlaying),
        new ButtonBuilder().setCustomId('stop').setEmoji('⏹️').setStyle(ButtonStyle.Danger).setDisabled(!isPlaying),
        new ButtonBuilder().setCustomId('skip').setEmoji('⏭️').setStyle(ButtonStyle.Primary).setDisabled(!isPlaying),
        new ButtonBuilder().setCustomId('loop').setEmoji('🔁').setStyle(queue && queue.repeatMode !== 0 ? ButtonStyle.Success : ButtonStyle.Secondary).setDisabled(!isPlaying),
        new ButtonBuilder().setCustomId('shuffle').setEmoji('🔀').setStyle(ButtonStyle.Secondary).setDisabled(!isPlaying)
    );

    // Row 2: Seek, 24/7, Autoplay, Volume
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
        new StringSelectMenuOptionBuilder().setLabel('Bass Boost').setValue('bassboost').setEmoji('🔊'),
        new StringSelectMenuOptionBuilder().setLabel('Nightcore').setValue('nightcore').setEmoji('🌙'),
        new StringSelectMenuOptionBuilder().setLabel('Vaporwave').setValue('vaporwave').setEmoji('📼'),
        new StringSelectMenuOptionBuilder().setLabel('3D / 8D Audio').setValue('3d').setEmoji('🎧')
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

    // Row 5: Extras
    const row5 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('pl_menu').setLabel('Playlist').setEmoji('📂').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('open_theme').setEmoji('🎨').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('lyrics').setEmoji('📝').setStyle(ButtonStyle.Secondary).setDisabled(!isPlaying),
        new ButtonBuilder().setCustomId('show_history').setEmoji('📜').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('manage_song').setLabel('Song').setEmoji('🛠️').setStyle(ButtonStyle.Secondary).setDisabled(!isPlaying || (queue && queue.songs.length <= 1))
    );

    return {
        embeds: [embed],
        components: [controlRow, row2, row3, row4, row5]
    };
};

// --- HELPER: UPDATE DASHBOARD ---
async function updateDashboard(client, guildId, status) {
    const guildSettings = await GuildModel.findOne({ guildId: guildId });
    
    // Ambil theme dari DB
    const currentTheme = (guildSettings && guildSettings.cardTheme) ? guildSettings.cardTheme : 'classic';
    
    // Ambil Queue dari DisTube
    const queue = client.distube ? client.distube.getQueue(guildId) : null;
    
    // Panggil generateDashboard dengan passing 'client'
    const dashboardData = generateDashboard(client, status, queue, currentTheme);
    
    let files = [];
    if (status === 'playing' && queue && queue.songs && queue.songs.length > 0) {
        const buffer = await generateMusicCard(queue.songs[0], queue.currentTime, currentTheme);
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
                    guildSettings.dashboardId = newMsg.id;
                    await guildSettings.save(); 
                }
            }
        } catch (err) { console.error('[Update Dash Error]', err); }
    }

    // 2. UPDATE TEMP DASHBOARD (!summon)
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

// --- HELPER: CLEAN TEMP DASHBOARD ---
async function cleanTempDashboard(client, guildId) {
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

module.exports = {
    generateMusicCard,
    generateDashboard,
    updateDashboard,
    cleanTempDashboard
};