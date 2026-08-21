const { SlashCommandBuilder, AttachmentBuilder } = require('discord.js');
const { generateDashboard, generateMusicCard, cleanTempDashboard } = require('../../utils/dashboard');
const TempDashboardModel = require('../../schemas/TempDashboard');
const GuildModel = require('../../schemas/Guild');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('summon')
        .setDescription('Panggil Dashboard Musik ke channel ini'),

    async execute(interaction, client) {
        if (!interaction.member.voice.channel) return interaction.reply({ content: '❌ Masuk Voice Channel dulu!', ephemeral: true });

        await interaction.deferReply();

        // 1. Bersihkan Dashboard Lama
        await cleanTempDashboard(client, interaction.guild.id);

        // 2. Ambil Queue DisTube
        const queue = client.distube.getQueue(interaction.guild.id);

        // 3. Ambil Tema
        const guildSettings = await GuildModel.findOne({ guildId: interaction.guild.id });
        const currentTheme = (guildSettings && guildSettings.cardTheme) ? guildSettings.cardTheme : 'classic';

        // 4. Generate Dashboard
        const isPlaying = queue && queue.playing;
        const dashboardData = generateDashboard(client, isPlaying ? 'playing' : 'idle', queue, currentTheme);

        // Jika sedang main lagu, generate kartu
        if (isPlaying && queue.songs && queue.songs[0]) {
            const buffer = await generateMusicCard(queue.songs[0], queue.currentTime, currentTheme);
            if (buffer) dashboardData.files = [new AttachmentBuilder(buffer, { name: 'musicard.png' })];
        }

        const msg = await interaction.channel.send(dashboardData);

        // 5. Simpan ID Dashboard Baru ke DB
        await TempDashboardModel.findOneAndUpdate(
            { guildId: interaction.guild.id },
            { channelId: interaction.channel.id, messageId: msg.id },
            { upsert: true, new: true }
        );

        await interaction.editReply({ content: '✅ Dashboard dipanggil!' });
    }
};