const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('queue')
        .setDescription('Tampilkan daftar antrian lagu saat ini'),

    async execute(interaction, client) {
        const queue = client.distube.getQueue(interaction.guild.id);
        if (!queue || !queue.songs || queue.songs.length === 0) {
            return interaction.reply({ content: '❌ Antrian kosong.', ephemeral: true });
        }

        const songs = queue.songs;
        const totalPages = Math.max(1, Math.ceil(songs.length / 10));
        let page = 0;

        // Fungsi generate embed
        const generateEmbed = (pageIndex) => {
            const start = pageIndex * 10;
            const currentQueue = songs.slice(start, start + 10);
            
            const desc = currentQueue.map((track, i) => {
                const idx = start + i + 1;
                const prefix = idx === 1 ? '▶️ **Sedang Diputar:**' : `**${idx}.**`;
                return `${prefix} [${track.name}](${track.url}) - \`${track.formattedDuration}\``;
            }).join('\n');

            return new EmbedBuilder()
                .setTitle(`🎵 Antrian Lagu (${songs.length})`)
                .setDescription(desc || 'Kosong')
                .setFooter({ text: `Halaman ${pageIndex + 1} dari ${totalPages} | Durasi Total: ${queue.formattedDuration}` })
                .setColor('Blue');
        };

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('q_prev').setEmoji('⬅️').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('q_next').setEmoji('➡️').setStyle(ButtonStyle.Secondary)
        );

        const msg = await interaction.reply({ 
            embeds: [generateEmbed(0)], 
            components: [row], 
            fetchReply: true 
        });

        // Collector untuk tombol Next/Prev
        const collector = msg.createMessageComponentCollector({ time: 60000 });

        collector.on('collect', async i => {
            if (i.user.id !== interaction.user.id) return i.reply({ content: '❌ Bukan urusanmu.', ephemeral: true });
            
            if (i.customId === 'q_prev') {
                page = page > 0 ? page - 1 : totalPages - 1;
            } else if (i.customId === 'q_next') {
                page = page + 1 < totalPages ? page + 1 : 0;
            }
            await i.update({ embeds: [generateEmbed(page)] });
        });
    }
};