const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Tampilkan daftar perintah bot'),

    async execute(interaction, client) {
        const embed = new EmbedBuilder()
            .setTitle('🤖 EmptyBot Command List')
            .setColor('Gold')
            .setThumbnail(client.user.displayAvatarURL())
            .addFields(
                { name: '🎵 Musik', value: '`/play`, `/stop`, `/skip`, `/pause`, `/queue`, `/volume`, `/lyrics`, `/filter`, `/247`, `/autoplay`, `/summon`' },
                { name: '🔊 Voice', value: '`/setup` (untuk membuat room voice)' },
                { name: '🛠️ Utility', value: '`/vn` (Text to Speech), `/report` (Laporan), `/help`' },
                { name: '🛡️ Moderation', value: '`/kick`, `/ban`, `/warn`' }
            )
            .setFooter({ text: 'Gunakan tombol Dashboard untuk kontrol lebih mudah!' });

        await interaction.reply({ embeds: [embed] });
    }
};