const { 
    EmbedBuilder, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle 
} = require('discord.js');

/**
 * Membuat antarmuka visual untuk Voice Manager
 * @returns {Object} Payload pesan (embeds & components)
 */
const generateVoiceInterface = () => {
    const embed = new EmbedBuilder()
        .setAuthor({ name: 'VOICE CHANNEL MANAGER', iconURL: 'https://cdn.discordapp.com/emojis/866687435889246228.gif' })
        .setTitle('🔊 Create & Manage Your Own Room')
        .setDescription(`
        **Selamat Datang di Voice System!**
        Klik tombol di bawah ini untuk mengatur room pribadi kamu secara instan.
        
        > 💡 **Cara Pakai:**
        > 1. Masuk ke **[➕ Create Room]**
        > 2. Gunakan panel ini untuk mengontrol room kamu.
        
        👑 **Hanya Owner Room yang bisa mengubah pengaturan.**
        `)
        .setColor('#5865F2') // Blurple Discord
        .setThumbnail('https://cdn.discordapp.com/emojis/944863385737875496.png')
        .setImage('https://media.discordapp.net/attachments/1101138096277110864/1141364276183679057/music_banner.gif?width=800&height=200')
        .addFields(
            { name: '🔒 **Privacy & Access**', value: '`Lock` `Unlock` `Hide` `Show`', inline: true },
            { name: '👥 **User Management**', value: '`Trust` `Block` `Kick` `Limit`', inline: true },
            { name: '⚙️ **Room Settings**', value: '`Rename` `Transfer` `Claim`', inline: true }
        )
        .setFooter({ text: 'Powered by EmptyBot Voice System • Auto-Delete on Empty' });

    // Row 1: Privasi (Lock/Unlock/Hide/Show)
    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('temp_lock').setEmoji('🔒').setLabel('Lock').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_unlock').setEmoji('🔓').setLabel('Unlock').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_hide').setEmoji('👻').setLabel('Hide').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_show').setEmoji('👁️').setLabel('Show').setStyle(ButtonStyle.Secondary)
    );

    // Row 2: Pengaturan Room (Name, Limit, Claim, Delete)
    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('temp_name').setEmoji('✏️').setLabel('Rename').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_limit').setEmoji('👥').setLabel('Limit').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_claim').setEmoji('👑').setLabel('Claim').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_delete').setEmoji('🗑️').setLabel('Delete').setStyle(ButtonStyle.Secondary)
    );

    // Row 3: Manajemen User (Trust/Block/Kick/Transfer)
    const row3 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('temp_trust_menu').setEmoji('🤝').setLabel('Trust User').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_block_menu').setEmoji('🚫').setLabel('Block User').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_kick_menu').setEmoji('👟').setLabel('Kick User').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('temp_transfer_menu').setEmoji('🔁').setLabel('Transfer').setStyle(ButtonStyle.Secondary)
    );

    return { embeds: [embed], components: [row1, row2, row3] };
};

module.exports = { generateVoiceInterface };