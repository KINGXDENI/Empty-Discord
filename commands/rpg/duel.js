const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const RPGModel = require('../../schemas/RPG');
const { getPlayerStats, createHealthBar } = require('../../utils/rpgGame');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('duel')
        .setDescription('Tantang player lain bertarung (PvP)')
        .addUserOption(opt => opt.setName('target').setDescription('Lawan duel').setRequired(true))
        .addIntegerOption(opt => opt.setName('bet').setDescription('Taruhan Gold (Opsional)')),

    async execute(interaction, client) {
        const targetUser = interaction.options.getUser('target');
        const bet = interaction.options.getInteger('bet') || 0;

        if (targetUser.id === interaction.user.id) return interaction.reply({ content: '❌ Jangan gila, masa lawan diri sendiri?', ephemeral: true });
        if (targetUser.bot) return interaction.reply({ content: '❌ Bot terlalu kuat untuk dilawan.', ephemeral: true });

        // Ambil Data Kedua Player
        const p1 = await RPGModel.findOne({ userId: interaction.user.id });
        const p2 = await RPGModel.findOne({ userId: targetUser.id });

        if (!p1) return interaction.reply({ content: '❌ Kamu belum register RPG.', ephemeral: true });
        if (!p2) return interaction.reply({ content: `❌ ${targetUser.username} belum main RPG.`, ephemeral: true });

        // Cek Uang Taruhan
        if (bet > 0) {
            if (p1.gold < bet) return interaction.reply({ content: '❌ Uangmu kurang untuk taruhan!', ephemeral: true });
            if (p2.gold < bet) return interaction.reply({ content: '❌ Lawanmu miskin, tidak sanggup bayar taruhan.', ephemeral: true });
        }

        // --- KONFIRMASI DUEL ---
        const embedConfirm = new EmbedBuilder()
            .setTitle('⚔️ DUEL CHALLENGE')
            .setDescription(`${interaction.user} menantang ${targetUser}!\n💰 **Taruhan:** ${bet} Gold`)
            .setColor('Red');

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('duel_accept').setLabel('TERIMA').setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('duel_reject').setLabel('TOLAK').setStyle(ButtonStyle.Secondary)
        );

        const msg = await interaction.reply({ content: `${targetUser}`, embeds: [embedConfirm], components: [row], fetchReply: true });

        // Collector (Tunggu Jawaban Lawan)
        const collector = msg.createMessageComponentCollector({ 
            filter: i => i.user.id === targetUser.id, 
            time: 30000, 
            max: 1 
        });

        collector.on('collect', async i => {
            if (i.customId === 'duel_reject') {
                await i.update({ content: '🏳️ Duel ditolak.', embeds: [], components: [] });
                return;
            }

            // JIKA DITERIMA -> MULAI BATTLE
            // Hitung Stats Real-time
            const s1 = getPlayerStats(p1);
            const s2 = getPlayerStats(p2);
            
            let hp1 = s1.maxHp;
            let hp2 = s2.maxHp;
            let logs = [];
            let turn = 1;

            // Logika Battle Sederhana
            while (hp1 > 0 && hp2 > 0 && turn <= 15) {
                // P1 Serang
                const dmg1 = Math.max(1, Math.floor(s1.attack * (Math.random() * 0.4 + 0.8)) - s2.def);
                hp2 -= dmg1;
                
                // P2 Serang
                const dmg2 = Math.max(1, Math.floor(s2.attack * (Math.random() * 0.4 + 0.8)) - s1.def);
                hp1 -= dmg2;
                
                turn++;
            }

            // Tentukan Pemenang (Sisa HP terbanyak)
            const winner = hp1 >= hp2 ? p1 : p2;
            const loser = hp1 >= hp2 ? p2 : p1;
            const winnerUser = hp1 >= hp2 ? interaction.user : targetUser;

            // Transaksi Taruhan
            if (bet > 0) {
                winner.gold += bet;
                loser.gold -= bet;
                await winner.save();
                await loser.save();
            }

            // Visual Hasil
            const resultEmbed = new EmbedBuilder()
                .setTitle(`🏆 Winner: ${winnerUser.username}!`)
                .setColor('Gold')
                .setDescription(`
                Pertarungan sengit selama **${turn} ronde**!
                
                🔰 **${interaction.user.username}**: ${createHealthBar(Math.max(0, hp1), s1.maxHp)}
                🔰 **${targetUser.username}**: ${createHealthBar(Math.max(0, hp2), s2.maxHp)}
                
                💰 **Hadiah:** ${bet > 0 ? `Winner takes ${bet * 2} Gold!` : 'Harga diri.'}
                `);

            await i.update({ content: '', embeds: [resultEmbed], components: [] });
        });

        collector.on('end', collected => {
            if (collected.size === 0) interaction.editReply({ content: '⏱️ Tantangan kadaluarsa.', components: [] });
        });
    }
};