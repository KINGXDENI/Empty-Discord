const {
    Events,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    UserSelectMenuBuilder,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    PermissionFlagsBits,
    ChannelType,
    AttachmentBuilder
} = require('discord.js');
const { Client: GeniusClient } = require("genius-lyrics");

// Import Schemas
const GuildModel = require('../schemas/Guild');
const PlaylistModel = require('../schemas/Playlist');
const TempChannelModel = require('../schemas/TempChannel');
const BlacklistModel = require('../schemas/Blacklist');

// Import Utils
const { updateDashboard } = require('../utils/dashboard');

// Init Genius
const genius = new GeniusClient(process.env.GENIUS_ACCESS_TOKEN);
const OWNER_ID = process.env.OWNER_ID || '654792511977422854';

module.exports = {
    name: Events.InteractionCreate,
    async execute(interaction, client) {

        // 1. BLACKLIST CHECKER
        if (interaction.guildId) {
            const isBlacklisted = await BlacklistModel.findOne({ guildId: interaction.guildId });
            if (isBlacklisted) {
                if (interaction.user.id === OWNER_ID) { /* Bypass Owner */ } else {
                    const banEmbed = new EmbedBuilder()
                        .setTitle('⛔ SECURITY SYSTEM ALERT')
                        .setDescription(`**AKSES DITOLAK / ACCESS DENIED**\nServer ini telah masuk dalam daftar hitam (Blacklist).\n**Alasan:** ${isBlacklisted.reason}`)
                        .setColor('#8B0000')
                        .setFooter({ text: 'Hubungi Developer jika ini kesalahan.' });

                    if (interaction.isRepliable()) return interaction.reply({ embeds: [banEmbed], ephemeral: true });
                    return;
                }
            }
        }

        // 2. HANDLER SLASH COMMAND
        if (interaction.isChatInputCommand()) {
            const command = client.commands.get(interaction.commandName);
            if (!command) return;
            try {
                await command.execute(interaction, client);
            } catch (error) {
                console.error(error);
                if (interaction.replied || interaction.deferred) await interaction.followUp({ content: '❌ Error executing command.', ephemeral: true });
                else await interaction.reply({ content: '❌ Error executing command.', ephemeral: true });
            }
            return;
        }

        // 3. HANDLER MODAL SUBMIT
        if (interaction.isModalSubmit()) {
            // A. SAVE PLAYLIST
            if (interaction.customId === 'pl_save_modal') {
                await interaction.deferReply({ ephemeral: true });
                const name = interaction.fields.getTextInputValue('pl_name_input');
                const player = client.kazagumo.players.get(interaction.guild.id);

                if (!player || (player.queue.length === 0 && !player.queue.current)) {
                    return interaction.editReply('❌ Tidak ada lagu untuk disimpan.');
                }
                const tracksToSave = [];
                if (player.queue.current) tracksToSave.push(player.queue.current.uri);
                player.queue.forEach(t => tracksToSave.push(t.uri));

                await PlaylistModel.findOneAndUpdate(
                    { userId: interaction.user.id, name: name },
                    { tracks: tracksToSave },
                    { upsert: true, new: true }
                );
                return interaction.editReply(`✅ Playlist **"${name}"** berhasil disimpan!`);
            }

            // B. TEMP VOICE SETTINGS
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

            // C. REPORT SUBMIT
            if (interaction.customId === 'modal_submit_report') {
                await interaction.deferReply({ ephemeral: true });
                const settings = await GuildModel.findOne({ guildId: interaction.guild.id });

                if (!settings || !settings.reportChannel) return interaction.editReply('❌ Sistem report belum di-setup.');
                const reportChannel = interaction.guild.channels.cache.get(settings.reportChannel);
                if (!reportChannel) return interaction.editReply('❌ Channel report tidak ditemukan.');

                const title = interaction.fields.getTextInputValue('report_title');
                const desc = interaction.fields.getTextInputValue('report_desc');

                const reportEmbed = new EmbedBuilder()
                    .setTitle(`🚨 LAPORAN BARU: ${title}`)
                    .setColor('#FF0000')
                    .setThumbnail(interaction.user.displayAvatarURL())
                    .addFields(
                        { name: '👤 Pelapor', value: `${interaction.user} (\`${interaction.user.id}\`)`, inline: true },
                        { name: '📅 Waktu', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true },
                        { name: '📝 Isi Laporan', value: desc }
                    )
                    .setFooter({ text: 'Status: PENDING ⏳' });

                const adminRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('btn_report_resolve').setLabel('Selesaikan').setEmoji('✅').setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId('btn_report_dismiss').setLabel('Tolak').setEmoji('🗑️').setStyle(ButtonStyle.Secondary)
                );
                await reportChannel.send({ content: '@here Laporan masuk!', embeds: [reportEmbed], components: [adminRow] });
                return interaction.editReply('✅ **Laporan terkirim!** Admin akan segera mengeceknya.');
            }
        }

        // 4. HANDLER USER SELECT MENU (Temp Voice)
        if (interaction.isUserSelectMenu()) {
            const channel = interaction.member.voice.channel;
            const tempChannelData = await TempChannelModel.findOne({ channelId: channel?.id });

            if (!channel || !tempChannelData) return interaction.reply({ content: '❌ Kamu harus di Temp Voice.', ephemeral: true });
            if (interaction.user.id !== tempChannelData.ownerId && !interaction.member.permissions.has(PermissionFlagsBits.Administrator)) return interaction.reply({ content: '❌ Bukan owner room.', ephemeral: true });

            const targetUser = interaction.users.first();
            const targetMember = interaction.guild.members.cache.get(targetUser.id);

            if (interaction.customId === 'temp_trust_user') {
                await channel.permissionOverwrites.edit(targetUser.id, { Connect: true });
                return interaction.reply({ content: `✅ ${targetUser.username} diizinkan masuk.`, ephemeral: true });
            }
            if (interaction.customId === 'temp_block_user') {
                if (targetUser.id === OWNER_ID) return interaction.reply({ content: '🛑 Tidak bisa blokir Owner!', ephemeral: true });
                await channel.permissionOverwrites.edit(targetUser.id, { Connect: false });
                if (targetMember && targetMember.voice.channelId === channel.id) targetMember.voice.disconnect();
                return interaction.reply({ content: `🚫 ${targetUser.username} diblokir.`, ephemeral: true });
            }
            if (interaction.customId === 'temp_kick_user') {
                if (targetUser.id === OWNER_ID) return interaction.reply({ content: '🛑 Tidak bisa kick Owner!', ephemeral: true });
                if (targetMember && targetMember.voice.channelId === channel.id) {
                    await targetMember.voice.disconnect();
                    return interaction.reply({ content: `👟 ${targetUser.username} di-kick.`, ephemeral: true });
                }
                return interaction.reply({ content: '❌ User tidak ada di room.', ephemeral: true });
            }
            if (interaction.customId === 'temp_transfer_user') {
                tempChannelData.ownerId = targetUser.id;
                await tempChannelData.save();
                return interaction.reply({ content: `👑 Owner room sekarang: **${targetUser.username}**`, ephemeral: true });
            }
        }

        // --- GLOBAL DEFER HANDLING ---
        if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;

        const noDeferIds = [
            'pl_save', 'pl_load', 'pl_delete', 'song_remove', 'song_jump', 'show_history',
            'remove_select', 'jump_select', 'load_select', 'delete_select', 'theme_select',
            'temp_name', 'temp_limit', 'temp_trust_menu', 'temp_block_menu', 'temp_kick_menu', 'temp_transfer_menu',
            'pl_menu', 'open_theme', 'radio_select', 'mode_247', 'vol_menu', 'manage_song', 'vol_up', 'vol_down',
            'btn_open_report', 'btn_report_resolve', 'btn_report_dismiss', 'btn_close_ticket', 'btn_claim_ticket',
            'blacklist_select', 'blacklist_remove_select', 'rpg_class_select', 'rpg_adventure_again', 'rpg_gacha_again', 'rpg_profile_check'
        ];

        if (!noDeferIds.includes(interaction.customId) && !interaction.customId.startsWith('pl_select_')) {
            await interaction.deferUpdate().catch(() => { });
        }

        // 5. TEMP VOICE BUTTONS
        if (interaction.customId.startsWith('temp_')) {
            const channel = interaction.member.voice.channel;
            const tempChannelData = await TempChannelModel.findOne({ channelId: channel?.id });
            if (!channel || !tempChannelData) return interaction.reply({ content: '❌ Masuk ke Temp Voice dulu!', ephemeral: true });

            const isOwner = interaction.user.id === tempChannelData.ownerId || interaction.member.permissions.has(PermissionFlagsBits.Administrator);

            // Claim
            if (interaction.customId === 'temp_claim') {
                if (channel.members.has(tempChannelData.ownerId)) return interaction.reply({ content: '❌ Owner masih ada di room!', ephemeral: true });
                tempChannelData.ownerId = interaction.user.id;
                await tempChannelData.save();
                return interaction.reply({ content: '👑 Room berhasil di-claim!', ephemeral: true });
            }

            if (!isOwner) return interaction.followUp({ content: '❌ Hanya Owner Room.', ephemeral: true });

            // Actions
            if (interaction.customId === 'temp_lock') { await channel.permissionOverwrites.edit(interaction.guild.id, { Connect: false }); return interaction.followUp({ content: '🔒 Room dikunci.', ephemeral: true }); }
            if (interaction.customId === 'temp_unlock') { await channel.permissionOverwrites.edit(interaction.guild.id, { Connect: null }); return interaction.followUp({ content: '🔓 Room dibuka.', ephemeral: true }); }
            if (interaction.customId === 'temp_hide') { await channel.permissionOverwrites.edit(interaction.guild.id, { ViewChannel: false }); return interaction.followUp({ content: '👻 Room disembunyikan.', ephemeral: true }); }
            if (interaction.customId === 'temp_show') { await channel.permissionOverwrites.edit(interaction.guild.id, { ViewChannel: null }); return interaction.followUp({ content: '👁️ Room ditampilkan.', ephemeral: true }); }
            if (interaction.customId === 'temp_delete') { await channel.delete(); await TempChannelModel.deleteOne({ channelId: channel.id }); return; }

            // Modals & Menus
            if (interaction.customId === 'temp_name') {
                const modal = new ModalBuilder().setCustomId('temp_name_modal').setTitle('Ganti Nama Room').addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('new_name').setLabel("Nama Baru").setStyle(TextInputStyle.Short).setRequired(true)));
                return interaction.showModal(modal);
            }
            if (interaction.customId === 'temp_limit') {
                const modal = new ModalBuilder().setCustomId('temp_limit_modal').setTitle('Atur Limit User').addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('new_limit').setLabel("Jumlah (0=Unlimited)").setStyle(TextInputStyle.Short).setRequired(true)));
                return interaction.showModal(modal);
            }
            if (interaction.customId.endsWith('_menu')) {
                const actionId = interaction.customId.replace('_menu', '_user');
                const row = new ActionRowBuilder().addComponents(new UserSelectMenuBuilder().setCustomId(actionId).setPlaceholder('Pilih user target...').setMaxValues(1));
                return interaction.reply({ content: 'Pilih target:', components: [row], ephemeral: true });
            }
            return;
        }
        if (interaction.isButton()) {
            if (interaction.customId === 'rpg_adventure_again') {
                const command = client.commands.get('adventure');
                if (command) await command.execute(interaction, client);
            }
            else if (interaction.customId === 'rpg_gacha_again') {
                const command = client.commands.get('gacha');
                if (command) await command.execute(interaction, client);
            }
            else if (interaction.customId === 'rpg_profile_check') {
                const RPGModel = require('../schemas/RPG');
                const { GAME_DATA, getPlayerStats, createHealthBar } = require('../utils/rpgGame');

                let userData = await RPGModel.findOne({ userId: interaction.user.id });
                if (!userData) return interaction.reply({ content: '❌ Data tidak ditemukan.', ephemeral: true });

                const stats = getPlayerStats(userData);
                const embed = new EmbedBuilder()
                    .setTitle(`🛡️ ${interaction.user.username}'s Profile`)
                    .setColor('Blue')
                    .setThumbnail(interaction.user.displayAvatarURL())
                    .setDescription(`**Class:** ${userData.class} ${GAME_DATA.classes[userData.class.toLowerCase()]?.emoji || ''}\n**Level:** ${userData.level} \`(${userData.xp} XP)\``)
                    .addFields(
                        { name: '❤️ Health', value: createHealthBar(stats.maxHp, stats.maxHp), inline: false },
                        { name: '⚔️ Combat Stats', value: `ATK: \`${stats.attack}\`\nDEF: \`${stats.def}\``, inline: true },
                        { name: '💰 Wealth', value: `${userData.gold} Gold Coins`, inline: false }
                    );

                await interaction.reply({ embeds: [embed], ephemeral: true });
            }
        }

        // 6. MUSIC & DASHBOARD HANDLER
        const queue = client.distube.getQueue(interaction.guild.id);
        const allowedIds = ['pl_load', 'load_select', 'pl_delete', 'delete_select', 'show_history', 'theme_select', 'pl_menu', 'open_theme', 'radio_select', 'vol_menu', 'manage_song', 'btn_open_report', 'btn_report_resolve', 'btn_report_dismiss', 'btn_close_ticket', 'btn_claim_ticket', 'blacklist_select', 'blacklist_remove_select', 'rpg_class_select', 'rpg_adventure_again', 'rpg_gacha_again', 'rpg_profile_check'];

        if (!queue && !allowedIds.includes(interaction.customId)) return;

        // --- HANDLER SELECT MENU ---
        if (interaction.isStringSelectMenu()) {
            if (interaction.customId === 'filter_select') {
                if (!isDJ(interaction, queue)) return interaction.followUp({ content: '❌ Hanya DJ!', ephemeral: true });
                const filter = interaction.values[0];
                if (filter === 'normal') {
                    queue.filters.clear();
                } else {
                    queue.filters.set([filter]);
                }
                updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');
            }
            else if (interaction.customId === 'theme_select') {
                const selectedTheme = interaction.values[0];
                await GuildModel.findOneAndUpdate({ guildId: interaction.guild.id }, { cardTheme: selectedTheme }, { upsert: true });
                await interaction.deferUpdate();
                updateDashboard(client, interaction.guild.id, queue && queue.paused ? 'paused' : 'playing');
                await interaction.followUp({ content: `🎨 Tema: **${selectedTheme.toUpperCase()}**`, ephemeral: true });
            }
            else if (interaction.customId === 'load_select') {
                const playlistName = interaction.values[0];
                const playlist = await PlaylistModel.findOne({ userId: interaction.user.id, name: playlistName });
                if (!playlist) return interaction.update({ content: '❌ Playlist hilang.', components: [] });

                if (!interaction.member.voice.channel) return interaction.update({ content: '❌ Masuk voice channel dulu!', components: [] });

                await interaction.update({ content: `⏳ Memuat playlist **${playlistName}**...`, components: [] });
                
                try {
                    for (const uri of playlist.tracks) {
                        await client.distube.play(interaction.member.voice.channel, uri, {
                            textChannel: interaction.channel,
                            member: interaction.member
                        });
                    }
                    updateDashboard(client, interaction.guild.id, 'playing');
                    interaction.followUp({ content: `✅ Berhasil memuat playlist **${playlistName}**!`, ephemeral: true });
                } catch (e) {
                    interaction.followUp({ content: `❌ Terjadi kendala saat memuat playlist.`, ephemeral: true });
                }
            }
            else if (interaction.customId === 'radio_select') {
                await interaction.deferReply({ ephemeral: true });
                const radioType = interaction.values[0];
                let query = '';
                switch (radioType) {
                    case 'radio_lofi': query = 'https://www.youtube.com/watch?v=jfKfPfyJRdk'; break;
                    case 'radio_gaming': query = 'https://www.youtube.com/watch?v=4xDzrJKXOOY'; break;
                    case 'radio_sleep': query = 'https://www.youtube.com/watch?v=S_MOd40zlYU'; break;
                    case 'radio_indo': query = 'https://open.spotify.com/playlist/37i9dQZF1DXa2EiKmMLhFD'; break;
                    case 'radio_kpop': query = 'https://open.spotify.com/playlist/37i9dQZF1EQpesGsmIyqcW'; break;
                }
                
                if (!interaction.member.voice.channel) return interaction.editReply('❌ Masuk Voice Channel dulu!');

                try {
                    await client.distube.play(interaction.member.voice.channel, query, {
                        textChannel: interaction.channel,
                        member: interaction.member
                    });
                    updateDashboard(client, interaction.guild.id, 'playing');
                    await interaction.editReply(`📡 **Radio Connected!**`);
                } catch (e) {
                    await interaction.editReply(`❌ Gagal memuat radio: ${e.message}`);
                }
            }
            else if (interaction.customId === 'remove_select') {
                const index = parseInt(interaction.values[0]);
                if (isNaN(index) || !queue || index >= queue.songs.length) return interaction.reply({ content: '❌ Lagu sudah tidak ada.', ephemeral: true });

                const removedTrack = queue.songs[index];
                queue.songs.splice(index, 1);

                updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');
                interaction.update({ content: `🗑️ Dihapus: **${removedTrack.name}**`, components: [] });
            }
            else if (interaction.customId === 'blacklist_select') {
                if (interaction.user.id !== OWNER_ID) return interaction.reply({ content: '❌ Not Owner!', ephemeral: true });
                const selectedId = interaction.values[0];
                await interaction.deferReply();
                await BlacklistModel.create({ guildId: selectedId, reason: "Manual Ban", addedBy: interaction.user.tag });
                const targetGuild = client.guilds.cache.get(selectedId);
                if (targetGuild) await targetGuild.leave();
                await GuildModel.deleteOne({ guildId: selectedId });
                const embed = new EmbedBuilder().setTitle('🔨 Banned').setDescription(`Server **${selectedId}** di-blacklist.`).setColor('DarkRed');
                await interaction.editReply({ embeds: [embed] });
            }
            else if (interaction.customId === 'rpg_class_select') {
                // 1. CEK STATUS DEFER (Solusi Anti-Crash)
                // Jika belum di-defer oleh global handler, kita defer manual.
                if (!interaction.deferred && !interaction.replied) {
                    await interaction.deferUpdate();
                }

                const selectedClass = interaction.values[0];
                const RPGModel = require('../schemas/RPG');
                const {
                    GAME_DATA
                } = require('../utils/rpgGame');

                let user = await RPGModel.findOne({
                    userId: interaction.user.id
                });

                // Gunakan editReply / followUp yang aman
                if (user) {
                    return interaction.followUp({
                        content: '❌ Karakter sudah ada.',
                        ephemeral: true
                    });
                }

                const classData = GAME_DATA.classes[selectedClass];

                // --- 2. LOGIKA AUTO ROLE ---
                const roleName = classData.name;
                let role = interaction.guild.roles.cache.find(r => r.name === roleName);
                let roleStatus = "";

                // Buat Role jika belum ada
                if (!role) {
                    try {
                        let color = 'Default';
                        if (selectedClass === 'warrior') color = '#FF0000';
                        if (selectedClass === 'mage') color = '#0000FF';
                        if (selectedClass === 'rogue') color = '#00FF00';

                        role = await interaction.guild.roles.create({
                            name: roleName,
                            color: color,
                            reason: 'RPG Class System Auto-Create'
                        });
                    } catch (err) {
                        console.error("Gagal membuat role:", err);
                        roleStatus = "\n⚠️ Gagal membuat role (Bot butuh izin 'Manage Roles').";
                    }
                }

                // Pasang role
                if (role) {
                    try {
                        await interaction.member.roles.add(role);
                    } catch (err) {
                        console.error("Gagal pasang role:", err);
                        roleStatus = "\n⚠️ Gagal memasang role (Pastikan Role Bot ada di ATAS role Class).";
                    }
                }

                // 3. SIMPAN KE DATABASE
                await RPGModel.create({
                    userId: interaction.user.id,
                    guildId: interaction.guild.id,
                    class: classData.name,
                    stats: {
                        str: 5 + classData.bonus.str,
                        int: 5 + classData.bonus.int,
                        vit: 5 + classData.bonus.vit,
                        agi: 5 + classData.bonus.agi,
                        points: 0
                    }
                });

                // Gunakan editReply untuk mengganti Menu dengan Pesan Sukses
                await interaction.editReply({
                    content: `✅ **Selamat!** Kamu sekarang adalah seorang **${classData.name}** ${classData.emoji}!${roleStatus}\nKetik \`/adventure\` untuk mulai berburu!`,
                    components: [] // Hapus dropdown menu agar tidak bisa diklik lagi
                });
            }
            return;
        }

        // --- REPORT & TICKET HANDLER ---
        if (interaction.customId === 'btn_open_report') {
            const modal = new ModalBuilder().setCustomId('modal_submit_report').setTitle('Formulir Laporan')
                .addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('report_title').setLabel("Judul").setStyle(TextInputStyle.Short).setRequired(true)))
                .addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('report_desc').setLabel("Detail").setStyle(TextInputStyle.Paragraph).setRequired(true)));
            return interaction.showModal(modal);
        }
        if (['btn_report_resolve', 'btn_report_dismiss'].includes(interaction.customId)) {
            await interaction.deferUpdate();
            if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) return interaction.reply({ content: '❌ Staff Only.', ephemeral: true });

            const isResolve = interaction.customId === 'btn_report_resolve';
            const originalEmbed = interaction.message.embeds[0];
            const fieldPelapor = originalEmbed.fields.find(f => f.name === '👤 Pelapor');
            const reporterId = fieldPelapor ? fieldPelapor.value.match(/`(\d+)`/)?.[1] : null;

            if (isResolve && reporterId) {
                const user = await client.users.fetch(reporterId).catch(() => null);
                const ticketChannel = await interaction.guild.channels.create({
                    name: `ticket-${user ? user.username.substring(0, 10) : 'user'}`,
                    type: ChannelType.GuildText,
                    parent: interaction.channel.parent,
                    permissionOverwrites: [{ id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] }, { id: reporterId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }, { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }]
                });
                const ticketEmbed = new EmbedBuilder().setTitle('🎫 Ticket Open').setDescription(`Halo <@${reporterId}>, laporan diterima.`).setColor('Green');
                const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('btn_close_ticket').setLabel('Tutup').setStyle(ButtonStyle.Danger), new ButtonBuilder().setCustomId('btn_claim_ticket').setLabel('Claim').setStyle(ButtonStyle.Primary));
                await ticketChannel.send({ content: `<@${reporterId}>`, embeds: [ticketEmbed], components: [row] });
            }

            const newEmbed = new EmbedBuilder(originalEmbed.toJSON()).setColor(isResolve ? '#00FF00' : '#555555').setFooter({ text: `Status: ${isResolve ? 'CLOSED (Ticket)' : 'REJECTED'} by ${interaction.user.tag}` });
            await interaction.editReply({ embeds: [newEmbed], components: [] });
        }
        if (interaction.customId === 'btn_close_ticket') {
            await interaction.reply('🔒 Mengarsipkan...');
            const messages = await interaction.channel.messages.fetch({ limit: 100 });
            const log = messages.reverse().map(m => `[${new Date(m.createdTimestamp).toLocaleString()}] ${m.author.tag}: ${m.content}`).join('\n');
            const attachment = new AttachmentBuilder(Buffer.from(log, 'utf-8'), { name: `transcript-${interaction.channel.name}.txt` });

            const settings = await GuildModel.findOne({ guildId: interaction.guild.id });
            if (settings?.reportChannel) {
                const ch = interaction.guild.channels.cache.get(settings.reportChannel);
                if (ch) ch.send({ content: `📁 Ticket **${interaction.channel.name}** archived.`, files: [attachment] });
            }
            setTimeout(() => interaction.channel.delete().catch(() => { }), 3000);
        }

        // --- BUTTON HANDLER ---
        switch (interaction.customId) {
            case 'pause':
                if (!isDJ(interaction, queue)) return interaction.followUp({ content: '❌ Hanya DJ!', ephemeral: true });
                if (queue && !queue.paused) {
                    queue.pause();
                    updateDashboard(client, interaction.guild.id, 'paused');
                }
                break;
            case 'resume':
                if (!isDJ(interaction, queue)) return interaction.followUp({ content: '❌ Hanya DJ!', ephemeral: true });
                if (queue && queue.paused) {
                    queue.resume();
                    updateDashboard(client, interaction.guild.id, 'playing');
                }
                break;
            case 'skip':
                if (!isDJ(interaction, queue)) return interaction.followUp({ content: '❌ Hanya DJ!', ephemeral: true });
                if (queue) {
                    if (queue.songs.length <= 1 && !queue.autoplay) {
                        queue.stop();
                        updateDashboard(client, interaction.guild.id, 'idle');
                    } else {
                        queue.skip().catch(() => {});
                    }
                    interaction.followUp({ content: '⏭️ Skipped!', ephemeral: true });
                }
                break;
            case 'stop':
                if (!isDJ(interaction, queue)) return interaction.followUp({ content: '❌ Hanya DJ!', ephemeral: true });
                if (queue) {
                    queue.stop();
                    updateDashboard(client, interaction.guild.id, 'idle');
                }
                break;
            case 'loop':
                if (queue) {
                    const nextMode = (queue.repeatMode + 1) % 3;
                    queue.setRepeatMode(nextMode);
                    const loopText = nextMode === 1 ? 'TRACK' : (nextMode === 2 ? 'QUEUE' : 'OFF');
                    interaction.followUp({ content: `🔁 Loop: **${loopText}**`, ephemeral: true });
                    updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');
                }
                break;
            case 'shuffle':
                if (queue) {
                    queue.shuffle();
                    interaction.followUp({ content: '🔀 Shuffled!', ephemeral: true });
                    updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');
                }
                break;
            case 'vol_up':
            case 'vol_down':
                if (queue) {
                    const change = interaction.customId === 'vol_up' ? 10 : -10;
                    queue.setVolume(Math.max(0, Math.min(200, queue.volume + change)));
                    updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');
                    interaction.update({ content: `🔊 Volume: **${queue.volume}%**` });
                }
                break;
            case 'vol_menu':
                if (queue) {
                    const volRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('vol_down').setEmoji('🔉').setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder().setCustomId('vol_up').setEmoji('🔊').setStyle(ButtonStyle.Secondary)
                    );
                    interaction.reply({ content: `🔊 Volume: **${queue.volume}%**`, components: [volRow], ephemeral: true });
                }
                break;
            case 'autoplay':
                if (queue) {
                    const auto = queue.toggleAutoplay();
                    updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');
                    interaction.followUp({ content: `♾️ Autoplay: **${auto ? 'ON' : 'OFF'}**`, ephemeral: true });
                }
                break;
            case 'mode_247':
                await interaction.deferReply({ ephemeral: true });
                if (queue) {
                    if (!queue.data) queue.data = {};
                    const mode247 = !queue.data['247'];
                    queue.data['247'] = mode247;
                    updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');
                    interaction.editReply({ content: `🛡️ 24/7 Mode: **${mode247 ? 'ON' : 'OFF'}**` });
                }
                break;
            case 'lyrics':
                if (!queue || !queue.songs[0]) return interaction.followUp({ content: '❌ Lagu kosong.', ephemeral: true });
                interaction.followUp({ content: '🔍 Mencari lirik...', ephemeral: true });
                const currentSong = queue.songs[0];
                const lyrics = await getLyricsFromGenius(currentSong);
                if (lyrics) interaction.editReply({ content: '', embeds: [new EmbedBuilder().setTitle(`📜 ${currentSong.name}`).setDescription(lyrics.slice(0, 4000)).setColor('Blue')] });
                else interaction.editReply('❌ Lirik tidak ditemukan.');
                break;

            // MENU TRIGGERS
            case 'pl_menu':
                const plRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('pl_save').setEmoji('💾').setLabel('Save').setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId('pl_load').setEmoji('📂').setLabel('Load').setStyle(ButtonStyle.Primary),
                    new ButtonBuilder().setCustomId('pl_delete').setEmoji('🗑️').setLabel('Delete').setStyle(ButtonStyle.Danger)
                );
                interaction.reply({ content: '📂 Playlist Manager', components: [plRow], ephemeral: true });
                break;
            case 'pl_save':
                const plModal = new ModalBuilder().setCustomId('pl_save_modal').setTitle('Simpan Playlist').addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('pl_name_input').setLabel("Nama").setStyle(TextInputStyle.Short).setRequired(true)));
                interaction.showModal(plModal);
                break;
            case 'pl_load':
                const savedPls = await PlaylistModel.find({ userId: interaction.user.id });
                if (!savedPls.length) return interaction.reply({ content: '❌ Belum ada playlist.', ephemeral: true });
                const plMenu = new StringSelectMenuBuilder().setCustomId('load_select').setPlaceholder('Pilih Playlist');
                savedPls.slice(0, 25).forEach(p => plMenu.addOptions(new StringSelectMenuOptionBuilder().setLabel(p.name).setValue(p.name).setEmoji('🎵')));
                interaction.reply({ components: [new ActionRowBuilder().addComponents(plMenu)], ephemeral: true });
                break;
            case 'open_theme':
                const themeMenu = new StringSelectMenuBuilder().setCustomId('theme_select').setPlaceholder('Pilih Tema').addOptions(new StringSelectMenuOptionBuilder().setLabel('Classic').setValue('classic'), new StringSelectMenuOptionBuilder().setLabel('Dynamic').setValue('dynamic'));
                interaction.reply({ components: [new ActionRowBuilder().addComponents(themeMenu)], ephemeral: true });
                break;
            case 'seek_rw':
                if (!queue || !queue.songs[0]) return interaction.deferUpdate();
                const timeRw = Math.max(0, queue.currentTime - 10);
                queue.seek(timeRw);
                interaction.deferUpdate();
                updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');
                break;
            case 'seek_ff':
                if (!queue || !queue.songs[0]) return interaction.deferUpdate();
                const timeFf = Math.min(queue.songs[0].duration, queue.currentTime + 10);
                queue.seek(timeFf);
                interaction.deferUpdate();
                updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');
                break;
            case 'manage_song':
                if (!queue || queue.songs.length <= 1) return interaction.reply({ content: '❌ Antrian kosong, tidak ada yang bisa diatur.', ephemeral: true });
                const manageRow = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId('remove_select')
                        .setPlaceholder('🗑️ Pilih lagu untuk dihapus dari antrian')
                        .addOptions(
                            queue.songs.slice(1, 26).map((track, i) =>
                                new StringSelectMenuOptionBuilder()
                                    .setLabel(`${i + 1}. ${track.name}`.substring(0, 100))
                                    .setValue((i + 1).toString())
                                    .setDescription((track.uploader?.name || 'Unknown').substring(0, 50))
                            )
                        )
                );
                interaction.reply({ content: '🛠️ **Manage Queue**', components: [manageRow], ephemeral: true });
                break;
        }
    }
};

// --- HELPER FUNCTIONS ---

function isDJ(interaction, queue) {
    if (!queue || !queue.songs || !queue.songs[0]) return true;
    if (interaction.member.permissions.has(PermissionFlagsBits.Administrator)) return true;
    if (queue.songs[0].user && queue.songs[0].user.id === interaction.user.id) return true;
    return false;
}

async function getLyricsFromGenius(song) {
    try {
        const filterTitle = (song.name || '').replace(/[\(\[](official|video|audio|mv|lyrics|lirik|hd|mq|hq)[\)\]]/ig, "").replace(/ft\.|feat\./ig, "").trim();
        const artist = song.uploader?.name || '';
        const searches = await genius.songs.search(`${filterTitle} ${artist}`);
        if (!searches || searches.length === 0) return null;
        let lyrics = await searches[0].lyrics();
        return lyrics ? lyrics.replace(/\d*Embed$/, '').trim() : null;
    } catch (error) { return null; }
}