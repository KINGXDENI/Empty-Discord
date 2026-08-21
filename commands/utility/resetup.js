const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const GuildModel = require('../../schemas/Guild');
// Kita import command setup untuk dijalankan ulang
const SetupCommand = require('./setup');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('resetup')
        .setDescription('Hapus semua data bot & channel, lalu setup ulang (DANGER)')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction, client) {
        const guild = interaction.guild;

        await interaction.reply('⏳ **Mengahapus data lama...** Mohon tunggu.');

        // 1. Ambil data lama
        const settings = await GuildModel.findOne({ guildId: guild.id });

        // 2. Hapus Channel Lama
        if (settings) {
            const safeDelete = async (id) => {
                if (id) {
                    const ch = guild.channels.cache.get(id);
                    if (ch) await ch.delete().catch(() => {});
                }
            };

            await safeDelete(settings.musicChannel);
            await safeDelete(settings.aiChannel);
            await safeDelete(settings.reportChannel);
            await safeDelete(settings.interfaceChannel);
            
            // Hapus Channel Voice & Kategorinya
            const j2c = guild.channels.cache.get(settings.j2cChannel);
            if (j2c) {
                // Hapus kategori parent-nya juga jika kosong
                if (j2c.parentId) {
                    const cat = guild.channels.cache.get(j2c.parentId);
                    if (cat) await cat.delete().catch(() => {});
                }
                await j2c.delete().catch(() => {});
            }

            // Hapus Kategori Utama (Opsional, kita coba cari kategori musik)
            // (Biasanya kategori musik dihapus manual atau dibiarkan, tapi kode asli menghapus channelnya saja)
        }

        // 3. Hapus Data di DB
        await GuildModel.deleteOne({ guildId: guild.id });

        await interaction.editReply('✅ **Data lama bersih.** Memulai setup baru...');

        // 4. Jalankan Command Setup
        // Kita panggil execute milik setup.js secara manual
        try {
            // Karena setup.js biasanya me-reply, dan kita sudah reply,
            // kita harus "mengakali" interaksi agar setup.js bisa mengedit reply kita
            // atau kita copy logika setup.
            
            // CARA AMAN: Kita copy logika setup.js atau jalankan fungsinya.
            // Namun karena setup.js melakukan 'interaction.reply' (yang akan error jika sudah replied),
            // Kita akan melakukan setup manual di sini (Duplikasi logika agar aman).
            
            // --- LOGIKA SETUP ULANG (Versi Singkat) ---
            const { ChannelType } = require('discord.js');
            const { generateDashboard } = require('../../utils/dashboard');
            const { generateVoiceInterface } = require('../../utils/voiceGenerator');

            const category = await guild.channels.create({ name: '「 ✦ 𝗘𝗺𝗽𝘁𝘆 𝗕𝗼𝘁 ✦ 」', type: ChannelType.GuildCategory });
            const aiCh = await guild.channels.create({ name: '💬 ᵎ!ᵎ 𝗔𝗜 𝗖𝗵𝗮𝘁', type: ChannelType.GuildText, parent: category.id });
            const musicCh = await guild.channels.create({ name: '🎵 ᵎ!ᵎ 𝗥𝗲𝗾𝘂𝗲𝘀𝘁 𝗠𝘂𝘀𝗶𝗰', type: ChannelType.GuildText, parent: category.id });
            const reportCh = await guild.channels.create({ name: '🚨 ᵎ!ᵎ 𝗥𝗲𝗽𝗼𝗿𝘁 𝗟𝗼𝗴', type: ChannelType.GuildText, parent: category.id, permissionOverwrites: [{ id: guild.id, deny: [PermissionFlagsBits.ViewChannel] }] });

            const tempCategory = await guild.channels.create({ name: '「 ✦ 𝗧𝗲𝗺𝗽𝗼𝗿𝗮𝗿𝘆 𝗩𝗼𝗶𝗰𝗲 ✦ 」', type: ChannelType.GuildCategory });
            const interfaceCh = await guild.channels.create({ name: '⚙️ ᵎ!ᵎ 𝗦𝗲𝘁𝘁𝗶𝗻𝗴 𝗩𝗼𝗶𝗰𝗲', type: ChannelType.GuildText, parent: tempCategory.id });
            const j2cCh = await guild.channels.create({ name: '➕ ᵎ!ᵎ 𝗖𝗿𝗲𝗮𝘁𝗲 𝗩𝗼𝗶𝗰𝗲', type: ChannelType.GuildVoice, parent: tempCategory.id, userLimit: 0 });

            const dashboardData = generateDashboard(client, 'idle');
            const dashboardMsg = await musicCh.send(dashboardData);
            const voiceData = generateVoiceInterface();
            await interfaceCh.send(voiceData);

            await GuildModel.findOneAndUpdate({ guildId: guild.id }, {   
                guildName: guild.name, aiChannel: aiCh.id, musicChannel: musicCh.id, reportChannel: reportCh.id,
                dashboardId: dashboardMsg.id, cardTheme: 'classic', j2cChannel: j2cCh.id, interfaceChannel: interfaceCh.id
            }, { upsert: true, new: true });

            await interaction.followUp(`✅ **Re-Setup Selesai!** Channel baru telah dibuat.`);

        } catch (error) {
            console.error(error);
            await interaction.followUp('❌ Gagal saat membuat channel baru.');
        }
    }
};