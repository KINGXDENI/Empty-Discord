const { SlashCommandBuilder } = require('discord.js');
const GuildModel = require('../../schemas/Guild');

// Ganti dengan ID Anda atau ambil dari .env
const OWNER_ID = process.env.OWNER_ID || '654792511977422854';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('syncnames')
        .setDescription('Sinkronisasi nama server Discord ke Database (Owner Only)'),

    async execute(interaction, client) {
        // 1. SECURITY CHECK
        if (interaction.user.id !== OWNER_ID) {
            return interaction.reply({ content: '❌ **AKSES DITOLAK.** Command ini khusus Developer.', ephemeral: true });
        }

        await interaction.reply('⏳ **Memulai Sinkronisasi...** Mengambil data terbaru...');

        try {
            const allData = await GuildModel.find({});
            let updatedCount = 0;
            let notFoundCount = 0;

            // Loop semua data di database
            for (const doc of allData) {
                const guild = client.guilds.cache.get(doc.guildId);

                if (guild) {
                    // Jika bot masih ada di server, update nama sesuai Discord
                    if (doc.guildName !== guild.name) {
                        doc.guildName = guild.name;
                        await doc.save();
                        updatedCount++;
                    }
                } else {
                    // Jika bot sudah di-kick/leave
                    if (!doc.guildName || !doc.guildName.includes('Unknown')) {
                        doc.guildName = `Unknown Server (${doc.guildId})`;
                        await doc.save();
                        notFoundCount++;
                    }
                }
            }

            return interaction.editReply(
                `✅ **Sinkronisasi Selesai!**\n` +
                `📊 **Laporan:**\n` +
                `- Nama Diupdate: **${updatedCount}** server\n` +
                `- Bot Keluar/Tidak Ditemukan: **${notFoundCount}** server\n` +
                `- Total Database: **${allData.length}** data`
            );

        } catch (error) {
            console.error(error);
            return interaction.editReply(`❌ Terjadi error: \`${error.message}\``);
        }
    }
};