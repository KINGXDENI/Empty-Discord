const { Events, AttachmentBuilder } = require('discord.js');
const { Classic } = require("sylphacard");
const GuildModel = require('../schemas/Guild');

module.exports = {
    name: Events.GuildMemberAdd,
    async execute(member, client) {
        const settings = await GuildModel.findOne({ guildId: member.guild.id });
        if (!settings || !settings.welcomeChannel) return;

        const channel = member.guild.channels.cache.get(settings.welcomeChannel);
        if (!channel) return;

        try {
            // Generate Image pakai Sylphacard
            const card = await Classic({
                theme: 'classic',
                thumbnailImage: member.user.displayAvatarURL({ extension: 'png', size: 1024 }),
                backgroundImage: 'https://i.imgur.com/7J6x5Wn.png', // Ganti background sesuka hati
                name: member.user.username,
                nameColor: '#FFFFFF',
                progress: 100,
                progressColor: '#00FF00',
                progressBarColor: '#333333',
                author: `Member #${member.guild.memberCount}`,
                authorColor: '#AAAAAA',
                startTime: '0:00',
                endTime: 'WELCOME',
                timeColor: '#00FF00'
            });

            const attachment = new AttachmentBuilder(card, { name: 'welcome.png' });
            
            await channel.send({ 
                content: `Halo ${member}, Selamat datang di **${member.guild.name}**!`, 
                files: [attachment] 
            });

        } catch (err) {
            console.error("Welcome Error:", err);
        }
    }
};