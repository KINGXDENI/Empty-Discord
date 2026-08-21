const { SlashCommandBuilder } = require('discord.js');
const RPGModel = require('../../schemas/RPG');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('give')
        .setDescription('Kirim Gold atau Item ke player lain')
        .addUserOption(opt => opt.setName('target').setDescription('Penerima').setRequired(true))
        .addStringOption(opt => opt.setName('type').setDescription('gold / item').setRequired(true).addChoices({name:'Gold',value:'gold'}, {name:'Item',value:'item'}))
        .addStringOption(opt => opt.setName('value').setDescription('Jumlah Gold ATAU Nama Item').setRequired(true)),

    async execute(interaction, client) {
        const target = interaction.options.getUser('target');
        const type = interaction.options.getString('type');
        const value = interaction.options.getString('value');

        if (target.id === interaction.user.id) return interaction.reply({ content: '❌ Kirim ke diri sendiri?', ephemeral: true });

        const sender = await RPGModel.findOne({ userId: interaction.user.id });
        const receiver = await RPGModel.findOne({ userId: target.id });

        if (!sender || !receiver) return interaction.reply({ content: '❌ Kedua pihak harus sudah register RPG.', ephemeral: true });

        // --- KIRIM GOLD ---
        if (type === 'gold') {
            const amount = parseInt(value);
            if (isNaN(amount) || amount <= 0) return interaction.reply({ content: '❌ Masukkan angka valid.', ephemeral: true });
            if (sender.gold < amount) return interaction.reply({ content: '❌ Uangmu kurang.', ephemeral: true });

            sender.gold -= amount;
            receiver.gold += amount;
            
            await sender.save();
            await receiver.save();
            return interaction.reply(`💸 **Transfer Sukses!** Kamu mengirim 💰 ${amount} Gold ke ${target}.`);
        }

        // --- KIRIM ITEM ---
        if (type === 'item') {
            const itemIndex = sender.inventory.findIndex(i => i.itemId.toLowerCase() === value.toLowerCase());
            if (itemIndex === -1) return interaction.reply({ content: `❌ Kamu tidak punya item bernama "**${value}**" di inventory.`, ephemeral: true });

            const itemToSend = sender.inventory[itemIndex];

            // Pindahkan Item
            receiver.inventory.push({ itemId: itemToSend.itemId, amount: 1 });
            sender.inventory.splice(itemIndex, 1); // Hapus 1 item dari pengirim

            await sender.save();
            await receiver.save();
            return interaction.reply(`🎁 **Gift Sent!** Kamu mengirim **${itemToSend.itemId}** ke ${target}.`);
        }
    }
};