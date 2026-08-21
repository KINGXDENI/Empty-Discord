const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');
const RPGModel = require('../../schemas/RPG');
const { GAME_DATA, getPlayerStats, createHealthBar } = require('../../utils/rpgGame');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rpg')
        .setDescription('Masuk ke dunia RPG')
        .addSubcommand(sub => sub.setName('profile').setDescription('Lihat status karakter'))
        .addSubcommand(sub => sub.setName('start').setDescription('Buat karakter baru')),

    async execute(interaction, client) {
        const sub = interaction.options.getSubcommand();
        let userData = await RPGModel.findOne({ userId: interaction.user.id });

        // --- SUBCOMMAND: START (REGISTER) ---
        if (sub === 'start') {
            if (userData) return interaction.reply({ content: '❌ Kamu sudah punya karakter!', ephemeral: true });

            const menu = new StringSelectMenuBuilder()
                .setCustomId('rpg_class_select')
                .setPlaceholder('Pilih Class Karaktermu')
                .addOptions(
                    Object.entries(GAME_DATA.classes).map(([key, val]) => 
                        new StringSelectMenuOptionBuilder()
                            .setLabel(val.name)
                            .setDescription(val.desc)
                            .setValue(key)
                            .setEmoji(val.emoji)
                    )
                );

            await interaction.reply({
                content: '⚔️ **Selamat datang di Dunia RPG!** Pilih takdirmu:',
                components: [new ActionRowBuilder().addComponents(menu)],
                ephemeral: true
            });
            return;
        }

        // --- SUBCOMMAND: PROFILE ---
        if (sub === 'profile') {
            if (!userData) return interaction.reply({ content: '❌ Ketik `/rpg start` dulu!', ephemeral: true });

            const stats = getPlayerStats(userData);
            
            // Tampilan Profile yang Keren
            const embed = new EmbedBuilder()
                .setTitle(`🛡️ ${interaction.user.username}'s Profile`)
                .setColor(userData.class === 'Mage' ? 'Blue' : (userData.class === 'Rogue' ? 'Green' : 'Red'))
                .setThumbnail(interaction.user.displayAvatarURL())
                .setDescription(`**Class:** ${userData.class} ${GAME_DATA.classes[userData.class.toLowerCase()]?.emoji || ''}\n**Level:** ${userData.level} \`(${userData.xp} XP)\``)
                .addFields(
                    { name: '❤️ Health', value: createHealthBar(stats.maxHp, stats.maxHp), inline: false },
                    { name: '⚔️ Combat Stats', value: `ATK: \`${stats.attack}\`\nDEF: \`${stats.def}\`\nCRIT: \`${userData.stats.agi}%\``, inline: true },
                    { name: '📊 Base Attributes', value: `STR: ${userData.stats.str}\nINT: ${userData.stats.int}\nVIT: ${userData.stats.vit}\nAGI: ${userData.stats.agi}`, inline: true },
                    { name: '🎒 Equipment', value: `🗡️ ${userData.equipment.weapon}\n🛡️ ${userData.equipment.armor}`, inline: false },
                    { name: '💰 Wealth', value: `${userData.gold} Gold Coins`, inline: false }
                );

            await interaction.reply({ embeds: [embed] });
        }
    }
};