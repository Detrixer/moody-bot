const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
} = require('discord.js');
const { addWarning, getWarnings } = require('./database');

const commands = [
  {
    data: new SlashCommandBuilder()
      .setName('ping')
      .setDescription('Check whether Moody is responding.'),
    async execute(interaction) {
      await interaction.reply({ content: 'Pong! 🏓' });
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('server')
      .setDescription('Show information about this server.'),
    async execute(interaction) {
      const guild = interaction.guild;
      const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle(guild.name)
        .setThumbnail(guild.iconURL({ size: 256 }))
        .addFields(
          { name: 'Server ID', value: guild.id, inline: true },
          { name: 'Members', value: String(guild.memberCount), inline: true },
          { name: 'Created', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('userinfo')
      .setDescription('Show information about a server member.')
      .addUserOption(option =>
        option.setName('user').setDescription('Member to inspect').setRequired(false)),
    async execute(interaction) {
      const user = interaction.options.getUser('user') || interaction.user;
      const member = interaction.options.getMember('user')
        || (user.id === interaction.user.id ? interaction.member : null);
      const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle(`User information: ${user.tag || user.username}`)
        .setThumbnail(user.displayAvatarURL({ size: 256 }))
        .addFields(
          { name: 'User ID', value: user.id, inline: true },
          { name: 'Account created', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:D>`, inline: true },
          { name: 'Joined server', value: member?.joinedTimestamp ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:D>` : 'Not available', inline: true },
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('kick')
      .setDescription('Kick a member from this server.')
      .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
      .addUserOption(option => option.setName('user').setDescription('Member to kick').setRequired(true))
      .addStringOption(option => option.setName('reason').setDescription('Reason for the kick').setMaxLength(500)),
    async execute(interaction) {
      const user = interaction.options.getUser('user', true);
      const member = interaction.options.getMember('user')
        || await interaction.guild.members.fetch(user.id).catch(() => null);
      const reason = interaction.options.getString('reason') || 'No reason provided';

      if (!member) {
        return interaction.reply({ content: 'That user is not a member of this server.', ephemeral: true });
      }
      if (!member.kickable) {
        return interaction.reply({ content: 'I cannot kick that member. Check my role position and permissions.', ephemeral: true });
      }

      await member.kick(`Requested by ${interaction.user.tag}: ${reason}`);
      await interaction.reply({ content: `👢 **${user.tag || user.username}** was kicked. Reason: ${reason}` });
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('ban')
      .setDescription('Ban a user from this server.')
      .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
      .addUserOption(option => option.setName('user').setDescription('User to ban').setRequired(true))
      .addStringOption(option => option.setName('reason').setDescription('Reason for the ban').setMaxLength(500)),
    async execute(interaction) {
      const user = interaction.options.getUser('user', true);
      const member = interaction.options.getMember('user');
      const reason = interaction.options.getString('reason') || 'No reason provided';

      if (member && !member.bannable) {
        return interaction.reply({ content: 'I cannot ban that member. Check my role position and permissions.', ephemeral: true });
      }

      await interaction.guild.members.ban(user.id, {
        reason: `Requested by ${interaction.user.tag}: ${reason}`,
      });
      await interaction.reply({ content: `🔨 **${user.tag || user.username}** was banned. Reason: ${reason}` });
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('timeout')
      .setDescription('Temporarily timeout a server member.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption(option => option.setName('user').setDescription('Member to timeout').setRequired(true))
      .addIntegerOption(option => option.setName('minutes').setDescription('Timeout duration in minutes (1–40320)').setMinValue(1).setMaxValue(40320).setRequired(true))
      .addStringOption(option => option.setName('reason').setDescription('Reason for the timeout').setMaxLength(500)),
    async execute(interaction) {
      const user = interaction.options.getUser('user', true);
      const member = interaction.options.getMember('user')
        || await interaction.guild.members.fetch(user.id).catch(() => null);
      const minutes = interaction.options.getInteger('minutes', true);
      const reason = interaction.options.getString('reason') || 'No reason provided';

      if (!member) {
        return interaction.reply({ content: 'That user is not a member of this server.', ephemeral: true });
      }
      if (!member.moderatable) {
        return interaction.reply({ content: 'I cannot timeout that member. Check my role position and permissions.', ephemeral: true });
      }

      await member.timeout(minutes * 60 * 1000, `Requested by ${interaction.user.tag}: ${reason}`);
      await interaction.reply({ content: `⏳ **${user.tag || user.username}** was timed out for ${minutes} minute(s). Reason: ${reason}` });
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('warn')
      .setDescription('Record a moderation warning for a member.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption(option => option.setName('user').setDescription('Member to warn').setRequired(true))
      .addStringOption(option => option.setName('reason').setDescription('Reason for the warning').setRequired(true).setMaxLength(500)),
    async execute(interaction) {
      const user = interaction.options.getUser('user', true);
      const reason = interaction.options.getString('reason', true);
      const warningId = addWarning({
        guildId: interaction.guildId,
        userId: user.id,
        moderatorId: interaction.user.id,
        reason,
      });

      await interaction.reply({
        content: `⚠️ Warning #${warningId} recorded for **${user.tag || user.username}**. Reason: ${reason}`,
        ephemeral: true,
      });
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('warnings')
      .setDescription('Show a member’s recent moderation warnings.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption(option => option.setName('user').setDescription('Member whose warnings to view').setRequired(true)),
    async execute(interaction) {
      const user = interaction.options.getUser('user', true);
      const warnings = getWarnings(interaction.guildId, user.id);

      if (warnings.length === 0) {
        return interaction.reply({ content: `No warnings found for **${user.tag || user.username}**.`, ephemeral: true });
      }

      const description = warnings.map(warning =>
        `**#${warning.id}** • <t:${Math.floor(new Date(`${warning.created_at} UTC`).getTime() / 1000)}:R>\nReason: ${warning.reason}\nModerator: <@${warning.moderator_id}>`
      ).join('\n\n');

      const embed = new EmbedBuilder()
        .setColor(0xfee75c)
        .setTitle(`Recent warnings: ${user.tag || user.username}`)
        .setDescription(description.slice(0, 4000))
        .setFooter({ text: `Showing ${warnings.length} most recent warning(s)` });

      await interaction.reply({ embeds: [embed], ephemeral: true });
    },
  },
];

module.exports = [...commands, ...require('./extra-commands')];
