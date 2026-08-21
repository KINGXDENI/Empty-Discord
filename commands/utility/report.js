const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('report')
        .setDescription('Tampilkan menu laporan/pengaduan di channel ini'),

    async execute(interaction, client) {
        const embed = new EmbedBuilder()
            .setTitle('📢 PUSAT PENGADUAN & LAPORAN')
            .setDescription('Temukan bug? Atau ada member yang melanggar rules?\nTekan tombol di bawah untuk membuat laporan rahasia ke Admin.')
            .setColor('Red')
            .setThumbnail('https://cdn-icons-png.flaticon.com/512/4942/4942441.png')
            .setFooter({ text: 'Identitas pelapor aman & tercatat di sistem.' });

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('btn_open_report')
                .setLabel('Buat Laporan')
                .setEmoji('📩')
                .setStyle(ButtonStyle.Danger)
        );

        await interaction.reply({ embeds: [embed], components: [row] });
    }
};