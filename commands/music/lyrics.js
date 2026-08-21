const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { Client: GeniusClient } = require("genius-lyrics");
const genius = new GeniusClient(process.env.GENIUS_ACCESS_TOKEN);

module.exports = {
    data: new SlashCommandBuilder()
        .setName('lyrics')
        .setDescription('Tampilkan lirik lagu saat ini'),

    async execute(interaction, client) {
        const queue = client.distube.getQueue(interaction.guild.id);
        if (!queue || !queue.songs[0]) return interaction.reply({ content: '❌ Tidak ada lagu yang diputar.', ephemeral: true });

        await interaction.deferReply();

        const track = queue.songs[0];
        const filterTitle = (track.name || '').replace(/[\(\[](official|video|audio|mv|lyrics|lirik|hd|mq|hq)[\)\]]/ig, "").replace(/ft\.|feat\./ig, "").trim();
        const artist = track.uploader?.name || '';
        
        try {
            const searches = await genius.songs.search(`${filterTitle} ${artist}`);
            if (!searches || searches.length === 0) return interaction.editReply('❌ Lirik tidak ditemukan.');

            const lyrics = await searches[0].lyrics();
            const lyricsShow = lyrics.length > 4000 ? lyrics.substring(0, 4000) + '...' : lyrics;

            const embed = new EmbedBuilder()
                .setTitle(`📜 Lirik: ${track.name}`)
                .setDescription(lyricsShow)
                .setColor('Blue')
                .setFooter({ text: 'Powered by Genius' });

            await interaction.editReply({ embeds: [embed] });
        } catch (e) {
            await interaction.editReply('❌ Error saat mengambil lirik.');
        }
    }
};