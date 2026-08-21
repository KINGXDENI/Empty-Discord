const { 
    Events, 
    EmbedBuilder, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    ChannelType, 
    PermissionFlagsBits, 
    AttachmentBuilder 
} = require('discord.js');
const chalk = require('chalk');

// Import Database Schemas
const GuildModel = require('../schemas/Guild');
const BlacklistModel = require('../schemas/Blacklist');
const PlaylistModel = require('../schemas/Playlist');
const TempDashboardModel = require('../schemas/TempDashboard');
const AfkModel = require('../schemas/Afk');

// Import Utils
const { handleAI } = require('../utils/aiHandler');
const { updateDashboard, generateDashboard, cleanTempDashboard, generateMusicCard } = require('../utils/dashboard');
const { generateVoiceInterface } = require('../utils/voiceGenerator');
const { addXp } = require('../utils/levelHandler');

// Konfigurasi Owner
const OWNER_ID = process.env.OWNER_ID || '654792511977422854'; 

// Helper: Pesan Sementara
const tempMsg = (channel, content) => {
    if(!channel) return;
    channel.send(content).then(msg => {
        setTimeout(() => msg.delete().catch(() => {}), 5000);
    }).catch(() => {});
};

module.exports = {
    name: Events.MessageCreate,
    async execute(message, client) {
        if (message.author.bot) return;

        // --- SISTEM LEVELING ---
        try {
            const newLevel = await addXp(message.author.id, message.guild.id, message.member);
            if (newLevel) {
                // Kirim notifikasi Level Up (Bisa diatur agar dihapus otomatis biar ga spam)
                message.channel.send(`🎉 **LEVEL UP!** Selamat ${message.author}, kamu naik ke **Level ${newLevel}**! 🚀`)
                    .then(msg => setTimeout(() => msg.delete().catch(() => {}), 5000));
            }
        } catch (err) {
            console.error("Level Error:", err);
        }
        // -----------------------

        // 1. CEK JIKA USER YANG AFK KEMBALI CHAT
        const isAfk = await AfkModel.findOne({
            userId: message.author.id,
            guildId: message.guild.id
        });
        if (isAfk) {
            await AfkModel.deleteOne({
                userId: message.author.id,
                guildId: message.guild.id
            });
            message.reply(`👋 Selamat datang kembali, ${message.author}! Status AFK dihapus.`).then(m => setTimeout(() => m.delete(), 5000));
        }

        // 2. CEK JIKA USER MENTION ORANG YANG AFK
        const mentioned = message.mentions.users.first();
        if (mentioned) {
            const targetAfk = await AfkModel.findOne({
                userId: mentioned.id,
                guildId: message.guild.id
            });
            if (targetAfk) {
                const time = Math.floor((Date.now() - targetAfk.timestamp) / 1000); // hitung detik
                // Format waktu simpel
                const min = Math.floor(time / 60);
                message.reply(`💤 **${mentioned.username}** sedang AFK (${min} menit yang lalu).\n📝 Alasan: ${targetAfk.reason}`);
            }
        }

        // 1. BLACKLIST CHECKER
        const isBlacklisted = await BlacklistModel.findOne({ guildId: message.guild.id });
        if (isBlacklisted) {
            // Owner bypass blacklist
            if (message.author.id === OWNER_ID) {
                // Lanjut ke logic command (agar owner bisa !blacklist remove)
            } else {
                const banEmbed = new EmbedBuilder()
                    .setColor('#8B0000')
                    .setAuthor({ name: '⛔ SYSTEM BLOCKED', iconURL: 'https://cdn-icons-png.flaticon.com/512/1008/1008955.png' })
                    .setDescription(`Maaf, Server **${message.guild.name}** telah diblokir dari penggunaan bot ini.\n**Alasan:** ${isBlacklisted.reason}`);
                
                return message.reply({ embeds: [banEmbed] }).then(m => setTimeout(() => m.delete().catch(()=>{}), 10000));
            }
        }

        // 2. AUTO UPDATE GUILD NAME
        let guildSettings = await GuildModel.findOne({ guildId: message.guild.id });
        if (guildSettings && guildSettings.guildName !== message.guild.name) {
            guildSettings.guildName = message.guild.name;
            await guildSettings.save();
        }
        
        // 3. CHANNEL SPECIFIC HANDLER (AI & MUSIC)
        // Cek null safe (?.)
        if (guildSettings?.aiChannel === message.channel.id) {
            return handleAI(client, message, message.content);
        }
        
        if (guildSettings?.musicChannel === message.channel.id) {
            // Hapus pesan user agar rapi
            if (message.deletable) setTimeout(() => message.delete().catch(() => {}), 500);
            return handleMusicRequest(client, message, message.content);
        }

        // 4. COMMAND HANDLER (PREFIX '!')
        const prefix = '!';
        if (!message.content.startsWith(prefix)) return;
        
        const args = message.content.slice(prefix.length).trim().split(/ +/);
        const command = args.shift().toLowerCase();
        
        // --- COMMAND LIST ---

        // A. SETUP SYSTEM
        if (command === 'setup') await handleSetup(client, message);
        if (command === 'resetup') await handleResetup(client, message);
        
        // B. SYNC NAMES (Owner)
        if (command === 'syncnames') {
            if (message.author.id !== OWNER_ID) return message.reply('❌ Command ini khusus Owner Bot.');
            const msg = await message.reply('⏳ **Memulai Sinkronisasi...**');
            try {
                const allData = await GuildModel.find({});
                let updatedCount = 0;
                for (const doc of allData) {
                    const guild = client.guilds.cache.get(doc.guildId);
                    if (guild) {
                        doc.guildName = guild.name;
                        await doc.save();
                        updatedCount++;
                    } else if (!doc.guildName) {
                        doc.guildName = `Unknown Server (${doc.guildId})`;
                        await doc.save();
                    }
                }
                return msg.edit(`✅ **Sinkronisasi Selesai!** Updated: ${updatedCount} server.`);
            } catch (err) {
                return msg.edit(`❌ Error: \`${err.message}\``);
            }
        }

        // C. REPORT SHORTCUT
        if (command === 'report') {
            const embed = new EmbedBuilder()
                .setTitle('📢 PUSAT PENGADUAN & LAPORAN')
                .setDescription('Temukan bug? Atau ada member yang melanggar rules?\nTekan tombol di bawah untuk membuat laporan rahasia ke Admin.')
                .setColor('Red')
                .setFooter({ text: 'Identitas pelapor aman & tercatat di sistem.' });

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('btn_open_report').setLabel('Buat Laporan').setEmoji('📩').setStyle(ButtonStyle.Danger)
            );
            return message.reply({ embeds: [embed], components: [row] });
        }

        // D. BLACKLIST MANAGER (Owner)
        if (command === 'blacklist') {
            if (message.author.id !== OWNER_ID) return;
            const sub = args[0]?.toLowerCase();
            const targetId = args[1];
            const reason = args.slice(2).join(' ') || 'Melanggar Terms of Service';

            if (sub === 'list') {
                const allBans = await BlacklistModel.find({});
                if (allBans.length === 0) return message.reply('✅ Tidak ada server yang di-blacklist.');
                const listEmbed = new EmbedBuilder().setTitle(`📜 Daftar Hitam Server (${allBans.length})`).setColor('DarkRed')
                    .setDescription(allBans.map((b, i) => `**${i + 1}.** \`${b.guildId}\` - ${b.reason.substring(0, 30)}...`).join('\n'));
                return message.reply({ embeds: [listEmbed] });
            }
            if (sub === 'info') {
                const data = await BlacklistModel.findOne({ guildId: targetId });
                if (!data) return message.reply('❌ ID Server tersebut bersih.');
                const infoEmbed = new EmbedBuilder().setTitle('🕵️ Blacklist Info').setColor('Red')
                    .addFields({ name: 'ID', value: `\`${data.guildId}\`` }, { name: 'Reason', value: data.reason });
                return message.reply({ embeds: [infoEmbed] });
            }
            // Logic Add/Remove Blacklist dengan Menu (Code disederhanakan, logic lengkap ada di Interaction)
            if (sub === 'add' && !targetId) {
                // Trigger menu via message reply logic (Simplified for brevity, refer to original discordBot.js logic for full menu)
                return message.reply('ℹ️ Gunakan `!blacklist add <ID>` atau gunakan fitur Menu jika tersedia.');
            }
            if (sub === 'add' && targetId) {
                const existing = await BlacklistModel.findOne({ guildId: targetId });
                if (existing) return message.reply('⚠️ Sudah di blacklist.');
                await BlacklistModel.create({ guildId: targetId, reason: reason, addedBy: message.author.tag });
                const targetGuild = client.guilds.cache.get(targetId);
                if (targetGuild) await targetGuild.leave().catch(() => {});
                return message.reply(`✅ Server \`${targetId}\` berhasil di-blacklist.`);
            }
            if (sub === 'remove') {
                const result = await BlacklistModel.deleteOne({ guildId: targetId });
                return result.deletedCount > 0 ? message.reply(`✅ Server \`${targetId}\` dihapus dari blacklist.`) : message.reply('❌ Tidak ditemukan.');
            }
        }

        // E. MUSIC COMMANDS (Play, Summon)
        if (command === 'summon') {
            if (!message.member.voice.channel) return message.reply('❌ Masuk Voice Channel dulu!');
            await cleanTempDashboard(client, message.guild.id);
            
            let player = client.kazagumo.players.get(message.guild.id);
            if (!player) {
                player = await client.kazagumo.createPlayer({ 
                    guildId: message.guild.id, 
                    textId: message.channel.id, 
                    voiceId: message.member.voice.channel.id, 
                    volume: 100, 
                    deaf: true 
                });
                player.data.set("autoplay", false); 
                player.data.set("history", []);
            } else { 
                player.setTextChannel(message.channel.id); 
            }
            
            const currentTheme = (guildSettings && guildSettings.cardTheme) ? guildSettings.cardTheme : 'classic';
            const dashboardData = generateDashboard(client, player.playing ? 'playing' : 'idle', player, currentTheme);
            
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
            return handleMusicRequest(client, message, args.join(' '));
        }

        // F. TEXT TO SPEECH
        if (command === 'vn') {
            if (!args.length) return tempMsg(message.channel, '❌ Ketik teks!');
            if (!message.member.voice.channel) return tempMsg(message.channel, '❌ Masuk Voice dulu!');
            const text = args.join(' ');
            const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&q=${encodeURIComponent(text)}&tl=id`;
            return handleMusicRequest(client, message, ttsUrl, 'youtube'); // Fallback engine
        }

        // G. MODERATION
        if (['kick', 'ban', 'warn'].includes(command)) {
            const target = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
            if (!target) return message.reply('❌ User tidak ditemukan.');
            if (target.id === OWNER_ID) return message.reply('🛑 Tidak bisa moderasi Owner!');

            if (command === 'kick') {
                if (!message.member.permissions.has(PermissionFlagsBits.KickMembers)) return message.reply('❌ Izin ditolak.');
                await target.kick().then(() => message.reply(`👟 ${target.user.tag} di-kick.`)).catch(() => message.reply('❌ Gagal kick.'));
            } 
            else if (command === 'ban') {
                if (!message.member.permissions.has(PermissionFlagsBits.BanMembers)) return message.reply('❌ Izin ditolak.');
                await target.ban().then(() => message.reply(`🔨 ${target.user.tag} di-ban.`)).catch(() => message.reply('❌ Gagal ban.'));
            } 
            else if (command === 'warn') {
                if (!message.member.permissions.has(PermissionFlagsBits.ModerateMembers)) return message.reply('❌ Izin ditolak.');
                await GuildModel.findOneAndUpdate(
                    { guildId: message.guild.id },
                    { $push: { warnings: { userId: target.id, modId: message.author.id, reason: args.slice(1).join(' ') || '-', date: Date.now() } } },
                    { upsert: true }
                );
                message.reply(`⚠️ ${target.user.tag} di-warn.`);
            }
        }
    }
};

// --- HELPER FUNCTIONS (LOCAL) ---

async function handleMusicRequest(client, message, query) {
    if (!message.member.voice.channel) return tempMsg(message.channel, `❌ <@${message.author.id}>, Masuk Voice Channel dulu!`);

    const loadingMsg = await message.channel.send({ content: `🔎 **Searching & Playing:** ${query}...` });
    const startTime = Date.now();
    console.log(chalk.cyan(`[DisTube] 🔍 [Chat Request by ${message.author.tag}] Mencari: "${query}" di Voice: "${message.member.voice.channel.name}"...`));

    try {
        await client.distube.play(message.member.voice.channel, query, {
            textChannel: message.channel,
            member: message.member
        });

        const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
        console.log(chalk.green(`[DisTube] ✔ Sukses memproses "${query}" dalam ${elapsed} detik!`));

        await loadingMsg.delete().catch(() => {});
        tempMsg(message.channel, `✅ Menambahkan permintaan lagu ke antrean. (${elapsed}s)`);
        updateDashboard(client, message.guild.id, 'playing');

    } catch (err) {
        console.error(chalk.red(`[Music Request Error]:`), err);
        await loadingMsg.delete().catch(() => {});
        tempMsg(message.channel, `❌ Gagal memutar lagu: \`${err?.message?.substring(0, 100) || err}\``);
    }
}

async function handleSetup(client, message) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply('❌ Perlu izin Administrator.');
    const guild = message.guild;
    const statusMsg = await message.reply('⏳ Setup dimulai...');

    try {
        const category = await guild.channels.create({ name: '「 ✦ 𝗘𝗺𝗽𝘁𝘆 𝗕𝗼𝘁 ✦ 」', type: ChannelType.GuildCategory });
        
        const aiCh = await guild.channels.create({ name: '💬 ᵎ!ᵎ 𝗔𝗜 𝗖𝗵𝗮𝘁', type: ChannelType.GuildText, parent: category.id });
        const musicCh = await guild.channels.create({ name: '🎵 ᵎ!ᵎ 𝗥𝗲𝗾𝘂𝗲𝘀𝘁 𝗠𝘂𝘀𝗶𝗰', type: ChannelType.GuildText, parent: category.id });
        const reportCh = await guild.channels.create({
            name: '🚨 ᵎ!ᵎ 𝗥𝗲𝗽𝗼𝗿𝘁 𝗟𝗼𝗴', type: ChannelType.GuildText, parent: category.id,
            permissionOverwrites: [{ id: guild.id, deny: [PermissionFlagsBits.ViewChannel] }]
        });

        const tempCategory = await guild.channels.create({ name: '「 ✦ 𝗧𝗲𝗺𝗽𝗼𝗿𝗮𝗿𝘆 𝗩𝗼𝗶𝗰𝗲 ✦ 」', type: ChannelType.GuildCategory });
        const interfaceCh = await guild.channels.create({ name: '⚙️ ᵎ!ᵎ 𝗦𝗲𝘁𝘁𝗶𝗻𝗴 𝗩𝗼𝗶𝗰𝗲', type: ChannelType.GuildText, parent: tempCategory.id });
        const j2cCh = await guild.channels.create({ name: '➕ ᵎ!ᵎ 𝗖𝗿𝗲𝗮𝘁𝗲 𝗩𝗼𝗶𝗰𝗲', type: ChannelType.GuildVoice, parent: tempCategory.id, userLimit: 0 });

        // Pass 'client' to generateDashboard
        const dashboardData = generateDashboard(client, 'idle');
        const dashboardMsg = await musicCh.send(dashboardData);

        const voiceData = generateVoiceInterface();
        await interfaceCh.send(voiceData);

        await GuildModel.findOneAndUpdate(
            { guildId: guild.id },
            {   
                guildName: guild.name, aiChannel: aiCh.id, musicChannel: musicCh.id, reportChannel: reportCh.id,
                dashboardId: dashboardMsg.id, cardTheme: 'classic', j2cChannel: j2cCh.id, interfaceChannel: interfaceCh.id
            },
            { upsert: true, new: true }
        );
        statusMsg.edit(`✅ Setup selesai!\n🎵 Musik: ${musicCh}\n🔊 Voice: ${j2cCh} & ${interfaceCh}`);
    } catch (error) {
        console.error(error);
        statusMsg.edit('❌ Gagal setup (Cek Permission Bot).');
    }
}

async function handleResetup(client, message) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply('❌ Perlu izin Administrator.');
    const guildId = message.guild.id;
    const settings = await GuildModel.findOne({ guildId: guildId });
    const statusMsg = await message.reply('⏳ Menghapus channel lama...');

    if (settings) {
        try {
            // Helper delete
            const del = async (id) => { if(id) await message.guild.channels.cache.get(id)?.delete().catch(()=>{}); };
            await del(settings.musicChannel);
            await del(settings.aiChannel);
            await del(settings.reportChannel);
            await del(settings.interfaceChannel);
            const j2c = message.guild.channels.cache.get(settings.j2cChannel);
            if(j2c) {
                if(j2c.parentId) await message.guild.channels.cache.get(j2c.parentId)?.delete().catch(()=>{});
                await j2c.delete().catch(()=>{});
            }
        } catch (e) {}
        await GuildModel.deleteOne({ guildId: guildId });
    }
    await statusMsg.edit('✅ Bersih. Mengulang setup...');
    await handleSetup(client, message);
}