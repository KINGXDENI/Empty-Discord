const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const RPGModel = require('../../schemas/RPG');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('marry')
        .setDescription('Lamar seseorang untuk menjadi pasangan RPG-mu')
        .addUserOption(opt => opt.setName('target').setDescription('Calon pasangan').setRequired(true)),

    async execute(interaction, client) {
        const target = interaction.options.getUser('target');
        
        if (target.id === interaction.user.id || target.bot) return interaction.reply({ content: '❌ Tidak valid.', ephemeral: true });

        const u1 = await RPGModel.findOne({ userId: interaction.user.id });
        const u2 = await RPGModel.findOne({ userId: target.id });

        if (!u1 || !u2) return interaction.reply({ content: '❌ Keduanya harus main RPG dulu.', ephemeral: true });
        if (u1.partnerId || u2.partnerId) return interaction.reply({ content: '❌ Salah satu dari kalian sudah punya pasangan! (Setia dong)', ephemeral: true });

        // Konfirmasi
        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('marry_yes').setLabel('TERIMA LAMARAN').setStyle(ButtonStyle.Success).setEmoji('💍'),
            new ButtonBuilder().setCustomId('marry_no').setLabel('TOLAK').setStyle(ButtonStyle.Danger)
        );

        const msg = await interaction.reply({ 
            content: `💍 ${target}, **${interaction.user.username}** melamarmu! Maukah kamu menjadi pasangannya?`, 
            components: [row],
            fetchReply: true 
        });

        const collector = msg.createMessageComponentCollector({ filter: i => i.user.id === target.id, time: 60000, max: 1 });

        collector.on('collect', async i => {
            if (i.customId === 'marry_no') {
                return i.update({ content: '💔 Lamaran ditolak. Sad.', components: [] });
            }

            u1.partnerId = target.id;
            u2.partnerId = interaction.user.id;
            // Bonus nikah: Dapat Gold
            u1.gold += 1000;
            u2.gold += 1000;
            
            await u1.save();
            await u2.save();

            await i.update({ content: `💖 **SELAMAT!** ${interaction.user} dan ${target} sekarang resmi menikah di dunia RPG!\n🎁 Hadiah pernikahan: +1000 Gold untuk masing-masing.`, components: [] });
        });
    }
};