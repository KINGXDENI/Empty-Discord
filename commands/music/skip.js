const { SlashCommandBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('skip')
        .setDescription('Lewati lagu saat ini'),

    async execute(interaction, client) {
        const queue = client.distube.getQueue(interaction.guild.id);
        if (!queue || !queue.songs[0]) return interaction.reply({ content: '❌ Tidak ada lagu yang diputar.', ephemeral: true });

        try {
            if (queue.songs.length <= 1 && !queue.autoplay) {
                await queue.stop();
                await interaction.reply('⏹️ **Antrean selesai!**');
            } else {
                await queue.skip();
                await interaction.reply('⏭️ **Skipped!**');
            }
        } catch (e) {
            await interaction.reply({ content: '❌ Gagal melewati lagu.', ephemeral: true });
        }
    }
};