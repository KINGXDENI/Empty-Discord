const { 
    SlashCommandBuilder, 
    EmbedBuilder, 
    ActionRowBuilder, 
    StringSelectMenuBuilder, 
    StringSelectMenuOptionBuilder 
} = require('discord.js');

const BlacklistModel = require('../../schemas/Blacklist');
const GuildModel = require('../../schemas/Guild');

// Ganti dengan ID Anda atau ambil dari .env
const OWNER_ID = process.env.OWNER_ID || '654792511977422854';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('blacklist')
        .setDescription('Sistem Keamanan & Blokir Server (Owner Only)')
        .addSubcommand(sub => 
            sub.setName('list')
                .setDescription('Lihat semua server yang di-blacklist')
        )
        .addSubcommand(sub => 
            sub.setName('info')
                .setDescription('Cek status blacklist server tertentu')
                .addStringOption(opt => opt.setName('server_id').setDescription('ID Server').setRequired(true))
        )
        .addSubcommand(sub => 
            sub.setName('add')
                .setDescription('Blokir server dari penggunaan bot')
                .addStringOption(opt => opt.setName('server_id').setDescription('ID Server (Kosongkan untuk memilih dari menu)'))
                .addStringOption(opt => opt.setName('reason').setDescription('Alasan blokir'))
        )
        .addSubcommand(sub => 
            sub.setName('remove')
                .setDescription('Hapus blokir server')
                .addStringOption(opt => opt.setName('server_id').setDescription('ID Server (Kosongkan untuk memilih dari menu)'))
        ),

    async execute(interaction, client) {
        // 1. SECURITY CHECK (Hanya Owner)
        if (interaction.user.id !== OWNER_ID) {
            return interaction.reply({ content: '❌ **AKSES DITOLAK.** Command ini khusus Developer.', ephemeral: true });
        }

        const sub = interaction.options.getSubcommand();
        const targetId = interaction.options.getString('server_id');
        const reason = interaction.options.getString('reason') || 'Melanggar Terms of Service';

        // --- SUBCOMMAND: LIST ---
        if (sub === 'list') {
            const allBans = await BlacklistModel.find({});
            if (allBans.length === 0) return interaction.reply('✅ Daftar blacklist bersih.');

            const listEmbed = new EmbedBuilder()
                .setTitle(`📜 Daftar Hitam Server (${allBans.length})`)
                .setColor('DarkRed')
                .setDescription(allBans.map((b, i) => `**${i + 1}.** \`${b.guildId}\` - ${b.reason.substring(0, 40)}...`).join('\n'))
                .setFooter({ text: 'Gunakan /blacklist info <ID> untuk detail.' });
            
            return interaction.reply({ embeds: [listEmbed], ephemeral: true });
        }

        // --- SUBCOMMAND: INFO ---
        if (sub === 'info') {
            const data = await BlacklistModel.findOne({ guildId: targetId });
            if (!data) return interaction.reply({ content: '❌ ID Server tersebut bersih (tidak ada di blacklist).', ephemeral: true });
            
            const infoEmbed = new EmbedBuilder()
                .setTitle('🕵️ Blacklist Intelligence')
                .setColor('Red')
                .addFields(
                    { name: 'Target ID', value: `\`${data.guildId}\``, inline: true },
                    { name: 'Executor', value: `${data.addedBy}`, inline: true },
                    { name: 'Reason', value: `${data.reason}` },
                    { name: 'Date', value: `<t:${Math.floor(data.date/1000)}:R>` }
                );
            return interaction.reply({ embeds: [infoEmbed], ephemeral: true });
        }

        // --- SUBCOMMAND: ADD ---
        if (sub === 'add') {
            // JIKA TIDAK ADA ID -> TAMPILKAN MENU
            if (!targetId) {
                const registeredGuilds = await GuildModel.find({});
                if (registeredGuilds.length === 0) return interaction.reply({ content: '❌ Belum ada server yang terdaftar di database.', ephemeral: true });

                const blacklistedIds = (await BlacklistModel.find({})).map(b => b.guildId);
                const availableGuilds = registeredGuilds.filter(g => !blacklistedIds.includes(g.guildId));

                if (availableGuilds.length === 0) return interaction.reply({ content: '✅ Semua server yang terdaftar aman.', ephemeral: true });

                const menu = new StringSelectMenuBuilder()
                    .setCustomId('blacklist_select')
                    .setPlaceholder('Pilih Server untuk di-Blacklist')
                    .addOptions(
                        availableGuilds.slice(0, 25).map(g => 
                            new StringSelectMenuOptionBuilder()
                                .setLabel((g.guildName || 'Unknown').substring(0, 50))
                                .setValue(g.guildId)
                                .setDescription(`ID: ${g.guildId}`)
                                .setEmoji('🚫')
                        )
                    );

                return interaction.reply({ content: '📜 **Pilih Target Eksekusi:**', components: [new ActionRowBuilder().addComponents(menu)], ephemeral: true });
            }

            // LOGIKA MANUAL (JIKA KETIK ID)
            const existing = await BlacklistModel.findOne({ guildId: targetId });
            if (existing) return interaction.reply({ content: '⚠️ Server ini sudah di-blacklist.', ephemeral: true });

            await BlacklistModel.create({
                guildId: targetId,
                reason: reason,
                addedBy: interaction.user.tag
            });

            // Bot Leave
            const targetGuild = client.guilds.cache.get(targetId);
            let statusLeave = "Bot tidak ada di server tersebut.";
            if (targetGuild) {
                await targetGuild.leave().catch(() => {});
                statusLeave = `✅ Bot berhasil keluar dari **${targetGuild.name}**.`;
            }

            // Hapus data setup lama
            await GuildModel.deleteOne({ guildId: targetId });

            const successEmbed = new EmbedBuilder()
                .setTitle('🔨 Banned Successfully')
                .setColor('DarkRed')
                .setDescription(`Server ID \`${targetId}\` berhasil dieksekusi.`)
                .addFields({ name: 'Reason', value: reason }, { name: 'Status', value: statusLeave });

            return interaction.reply({ embeds: [successEmbed] });
        }

        // --- SUBCOMMAND: REMOVE ---
        if (sub === 'remove') {
            // JIKA TIDAK ADA ID -> TAMPILKAN MENU
            if (!targetId) {
                const blacklistedServers = await BlacklistModel.find({});
                if (blacklistedServers.length === 0) return interaction.reply({ content: '✅ Daftar blacklist kosong.', ephemeral: true });

                const menu = new StringSelectMenuBuilder()
                    .setCustomId('blacklist_remove_select')
                    .setPlaceholder('Pilih Server untuk Dipulihkan')
                    .addOptions(
                        blacklistedServers.slice(0, 25).map(b => 
                            new StringSelectMenuOptionBuilder()
                                .setLabel(b.guildId)
                                .setValue(b.guildId)
                                .setDescription(`Reason: ${b.reason.substring(0, 50)}...`)
                                .setEmoji('🔓')
                        )
                    );

                return interaction.reply({ content: '🔓 **Pilih Server untuk Dihapus dari Blacklist:**', components: [new ActionRowBuilder().addComponents(menu)], ephemeral: true });
            }

            // LOGIKA MANUAL
            const result = await BlacklistModel.deleteOne({ guildId: targetId });
            if (result.deletedCount > 0) {
                return interaction.reply(`✅ **PENGAMPUNAN DIBERIKAN.**\nServer \`${targetId}\` telah dihapus dari blacklist.`);
            } else {
                return interaction.reply({ content: '❌ ID server tidak ditemukan di blacklist.', ephemeral: true });
            }
        }
    }
};