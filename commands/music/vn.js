const { SlashCommandBuilder } = require('discord.js');
const { updateDashboard } = require('../../utils/dashboard');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('vn')
        .setDescription('Bot berbicara (Text to Speech)')
        .addStringOption(opt => opt.setName('text').setDescription('Kata-kata yang ingin diucapkan').setRequired(true)),

    async execute(interaction, client) {
        const text = interaction.options.getString('text');
        const { channel } = interaction.member.voice;

        if (!channel) return interaction.reply({ content: '❌ Masuk Voice Channel dulu!', ephemeral: true });

        // URL Google TTS Bahasa Indonesia
        const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&q=${encodeURIComponent(text)}&tl=id`;

        try {
            await client.distube.play(channel, ttsUrl, {
                textChannel: interaction.channel,
                member: interaction.member
            });

            updateDashboard(client, interaction.guild.id, 'playing');
            await interaction.reply(`🗣️ **Mengatakan:** "${text}"`);
        } catch (error) {
            await interaction.reply({ content: `❌ Gagal memuat suara TTS: ${error.message}`, ephemeral: true });
        }
    }
};