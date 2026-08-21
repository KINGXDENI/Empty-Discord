const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const mongoose = require('mongoose');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Cek kecepatan respon bot'),

    async execute(interaction, client) {
        const sent = await interaction.reply({ content: '🏓 Pinging...', fetchReply: true });
        
        const latency = sent.createdTimestamp - interaction.createdTimestamp;
        const apiLatency = Math.round(client.ws.ping);
        
        // Cek kecepatan Database (MongoDB)
        const startDb = Date.now();
        await mongoose.connection.db.admin().ping();
        const dbLatency = Date.now() - startDb;

        const embed = new EmbedBuilder()
            .setTitle('🏓 Pong!')
            .setColor('Blue')
            .addFields(
                { name: '📡 Bot Latency', value: `\`${latency}ms\``, inline: true },
                { name: '💻 API Latency', value: `\`${apiLatency}ms\``, inline: true },
                { name: '🍃 Database', value: `\`${dbLatency}ms\``, inline: true }
            );

        await interaction.editReply({ content: '', embeds: [embed] });
    }
};