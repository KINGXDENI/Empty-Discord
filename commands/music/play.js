const { SlashCommandBuilder } = require('discord.js');
const chalk = require('chalk');
const { updateDashboard } = require('../../utils/dashboard');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('play')
        .setDescription('Memutar lagu atau playlist (YouTube/Spotify/SoundCloud)')
        .addStringOption(option =>
            option.setName('query')
                .setDescription('Judul lagu atau Link (YouTube/Spotify/SoundCloud)')
                .setRequired(true)
        ),

    async execute(interaction, client) {
        const query = interaction.options.getString('query');
        const { channel } = interaction.member.voice;

        if (!channel) return interaction.reply({ content: '❌ Masuk Voice Channel dulu!', ephemeral: true });

        await interaction.reply({ content: `🔍 **Mencari & Memutar:** \`${query}\`...` });

        const startTime = Date.now();
        console.log(chalk.cyan(`[DisTube] 🔍 [User: ${interaction.user.tag}] Mulai pencarian: "${query}" di Voice: "${channel.name}"...`));

        try {
            await client.distube.play(channel, query, {
                textChannel: interaction.channel,
                member: interaction.member
            });

            const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
            console.log(chalk.green(`[DisTube] ✔ Sukses memproses "${query}" dalam ${elapsed} detik!`));

            await interaction.editReply(`✅ Berhasil memproses permintaan musik! (${elapsed}s)`);
            updateDashboard(client, interaction.guild.id, 'playing');
        } catch (error) {
            console.error(chalk.red(`[Play Error]:`), error);
            await interaction.editReply(`❌ Gagal memutar lagu: \`${error?.message?.substring(0, 100) || error}\``);
        }
    }
};