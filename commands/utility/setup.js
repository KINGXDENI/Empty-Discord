const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const GuildModel = require('../../schemas/Guild');
const { generateDashboard } = require('../../utils/dashboard');
const { generateVoiceInterface } = require('../../utils/voiceGenerator');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup')
        .setDescription('Instalasi otomatis channel bot (Music, AI, Voice, Report)')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction, client) {
        let guild = interaction.guild;
        if (!guild && interaction.guildId) {
            try {
                guild = await client.guilds.fetch(interaction.guildId);
            } catch (e) {
                console.error('[Setup Error Fetching Guild]', e);
            }
        }

        if (!guild) {
            return interaction.reply({
                content: `❌ Gagal mendeteksi server (Guild ID: ${interaction.guildId || 'Tidak Ditemukan'}). Pastikan bot telah di-invite ke server ini dengan izin Administrator & role Bot sudah masuk di server!`,
                ephemeral: true
            });
        }

        // Cek apakah sudah pernah setup
        const existing = await GuildModel.findOne({ guildId: guild.id });
        if (existing) {
            return interaction.reply({
                content: '⚠️ Server ini sudah di-setup! Gunakan `/resetup` jika ingin mengulang dari awal.',
                ephemeral: true
            });
        }

        await interaction.reply('⏳ **Setup dimulai...** Membuat channel dan database...');

        try {
            // 1. Buat Kategori Utama
            const category = await guild.channels.create({
                name: '「 ✦ 𝗘𝗺𝗽𝘁𝘆 𝗕𝗼𝘁 ✦ 」',
                type: ChannelType.GuildCategory
            });

            // 2. Buat Channel Fitur
            const aiCh = await guild.channels.create({ name: '💬 ᵎ!ᵎ 𝗔𝗜 𝗖𝗵𝗮𝘁', type: ChannelType.GuildText, parent: category.id });
            const musicCh = await guild.channels.create({ name: '🎵 ᵎ!ᵎ 𝗥𝗲𝗾𝘂𝗲𝘀𝘁 𝗠𝘂𝘀𝗶𝗰', type: ChannelType.GuildText, parent: category.id });
            const reportCh = await guild.channels.create({
                name: '🚨 ᵎ!ᵎ 𝗥𝗲𝗽𝗼𝗿𝘁 𝗟𝗼𝗴',
                type: ChannelType.GuildText,
                parent: category.id,
                permissionOverwrites: [{ id: guild.id, deny: [PermissionFlagsBits.ViewChannel] }] // Hidden channel
            });

            // 3. Buat Kategori Voice Temp
            const tempCategory = await guild.channels.create({ name: '「 ✦ 𝗧𝗲𝗺𝗽𝗼𝗿𝗮𝗿𝘆 𝗩𝗼𝗶𝗰𝗲 ✦ 」', type: ChannelType.GuildCategory });
            const interfaceCh = await guild.channels.create({ name: '⚙️ ᵎ!ᵎ 𝗦𝗲𝘁𝘁𝗶𝗻𝗴 𝗩𝗼𝗶𝗰𝗲', type: ChannelType.GuildText, parent: tempCategory.id });
            const j2cCh = await guild.channels.create({ name: '➕ ᵎ!ᵎ 𝗖𝗿𝗲𝗮𝘁𝗲 𝗩𝗼𝗶𝗰𝗲', type: ChannelType.GuildVoice, parent: tempCategory.id, userLimit: 0 });

            // 4. Kirim Dashboard & Interface
            // Pass 'client' ke generateDashboard
            const dashboardData = generateDashboard(client, 'idle');
            const dashboardMsg = await musicCh.send(dashboardData);

            const voiceData = generateVoiceInterface();
            await interfaceCh.send(voiceData);

            // 5. Simpan ke MongoDB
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

            await interaction.editReply(`✅ **Setup Selesai!**\n🎵 Musik: ${musicCh}\n🔊 Voice: ${j2cCh} & ${interfaceCh}\n🚨 Report: ${reportCh}`);

        } catch (error) {
            console.error(error);
            await interaction.editReply('❌ Gagal membuat channel. Pastikan bot punya izin **Administrator** atau **Manage Channels**.');
        }
    }
};