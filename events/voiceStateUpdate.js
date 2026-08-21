const { Events, ChannelType, PermissionFlagsBits, ActivityType } = require('discord.js');
const GuildModel = require('../schemas/Guild');
const TempChannelModel = require('../schemas/TempChannel');

module.exports = {
    name: Events.VoiceStateUpdate,
    async execute(oldState, newState, client) {
        const guildId = newState.guild.id;
        
        // Ambil setting dari DB
        const settings = await GuildModel.findOne({ guildId: guildId });

        // A. USER JOIN "CREATE ROOM"
        if (settings && settings.j2cChannel && newState.channelId === settings.j2cChannel) {
            const user = newState.member.user;
            const member = newState.member;
            const category = newState.channel.parent;

            // --- LOGIKA SMART NAMING ---
            let roomName = `🎧 ${user.username}'s Room`; // Nama Default
            
            // Cek Aktivitas User (Game/Spotify/dll)
            if (member.presence && member.presence.activities.length > 0) {
                const activity = member.presence.activities[0];
                if (activity.type === ActivityType.Playing) roomName = `🎮 ${activity.name}`; 
                else if (activity.type === ActivityType.Listening) roomName = `🎵 ${activity.name}`;
                else if (activity.type === ActivityType.Streaming) roomName = `🔴 Live: ${activity.name}`;
            }

            // Buat Voice Channel Baru
            try {
                const createdChannel = await newState.guild.channels.create({
                    name: roomName,
                    type: ChannelType.GuildVoice,
                    parent: category,
                    permissionOverwrites: [
                        { id: user.id, allow: [PermissionFlagsBits.ManageChannels, PermissionFlagsBits.Connect, PermissionFlagsBits.MoveMembers] }
                    ]
                });

                // Pindahkan user ke channel baru
                await newState.setChannel(createdChannel);

                // Simpan ke DB
                await TempChannelModel.create({
                    channelId: createdChannel.id,
                    guildId: guildId,
                    ownerId: user.id
                });
            } catch (err) {
                console.error("Gagal membuat temp channel:", err);
            }
        }

        // B. USER LEAVE TEMP CHANNEL (AUTO DELETE)
        if (oldState.channelId) {
            const tempChannelData = await TempChannelModel.findOne({ channelId: oldState.channelId });
            
            if (tempChannelData) {
                const channel = oldState.channel;
                // Jika channel kosong (0 member), hapus dari Discord DAN DB
                if (channel && channel.members.size === 0) {
                    await channel.delete().catch(() => {});
                    await TempChannelModel.deleteOne({ channelId: oldState.channelId });
                }
            }
        }
    },
};