const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const GuildModel = require('../../schemas/Guild');
const { getAvailableModels } = require('../../utils/aiHandler');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('aimodel')
        .setDescription('Lihat atau ganti model AI yang digunakan bot di server ini.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addStringOption(option => 
            option.setName('model')
                .setDescription('Pilih model AI yang ingin digunakan.')
                .setRequired(false)
                .addChoices(
                    { name: 'DeepSeek V4 Pro (Recommended)', value: 'DeepSeek-V4-Pro' },
                    { name: 'OpenRouter Free', value: 'openrouter/free' },
                    { name: 'MiniMax M2.7', value: 'MiniMaxAI/MiniMax-M2.7' },
                    { name: 'SenseNova Flash Lite', value: 'sensenova-6.7-flash-lite' },
                    { name: 'Auto (Otomatis)', value: 'auto' }
                )
        ),

    async execute(interaction, client) {
        await interaction.deferReply();

        const guildId = interaction.guildId;
        let guildSettings = await GuildModel.findOne({ guildId });

        const selectedModel = interaction.options.getString('model');

        if (!selectedModel) {
            // Tampilkan model saat ini dan daftar model yang tersedia
            const currentModel = guildSettings?.aiModel || process.env.DEFAULT_AI_MODEL || 'DeepSeek-V4-Pro';
            const allModels = await getAvailableModels();

            const embed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle('🤖 Konfigurasi Model AI')
                .setDescription(`Model AI aktif di server ini: **\`${currentModel}\`**\n\nUntuk mengganti model, gunakan \`/aimodel model:<nama_model>\``)
                .addFields({
                    name: '📋 Model Tersedia di API (Contoh)',
                    value: allModels.slice(0, 15).map(m => `• \`${m}\``).join('\n') || 'Tidak ada data model.'
                })
                .setFooter({ text: 'API Provider: ai.tioo.eu.org' });

            return interaction.editReply({ embeds: [embed] });
        }

        // Simpan model baru
        await GuildModel.findOneAndUpdate(
            { guildId },
            { aiModel: selectedModel },
            { upsert: true, new: true }
        );

        return interaction.editReply(`✅ Berhasil mengganti model AI server ini menjadi: **\`${selectedModel}\`**! 🚀`);
    }
};
