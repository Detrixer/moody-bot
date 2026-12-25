const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType,
} = require('discord.js');

const commands = [];
const P = PermissionFlagsBits;
const add = (data, execute) => commands.push({ data, execute });
const clean = (v, max = 1800) => String(v ?? '').replace(/@everyone/g, '@\u200beveryone').replace(/@here/g, '@\u200bhere').slice(0, max);
const textChannel = c => Boolean(c && c.isTextBased() && typeof c.send === 'function');
const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const duration = ms => {
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600);
  const m = Math.floor(s % 3600 / 60), sec = s % 60;
  return [d && d + 'd', h && h + 'h', m && m + 'm', sec + 's'].filter(Boolean).join(' ');
};

function calculate(input) {
  const text = input.replace(/\s+/g, '');
  if (!text || text.length > 100) throw new Error('Expression must contain 1–100 characters.');
  const tokens = text.match(/\d+(?:\.\d+)?|[()+\-*/%^]/g) || [];
  if (tokens.join('') !== text) throw new Error('Only numbers and + - * / % ^ parentheses are supported.');
  let p = 0;
  function primary() {
    const t = tokens[p++];
    if (t === '(') { const n = sum(); if (tokens[p++] !== ')') throw new Error('Missing closing parenthesis.'); return n; }
    if (t === undefined || !/^\d+(?:\.\d+)?$/.test(t)) throw new Error('Expected a number.');
    return Number(t);
  }
  function unary() {
    if (tokens[p] === '+') { p++; return unary(); }
    if (tokens[p] === '-') { p++; return -unary(); }
    return primary();
  }
  function power() { const n = unary(); if (tokens[p] === '^') { p++; return Math.pow(n, power()); } return n; }
  function product() {
    let n = power();
    while (['*', '/', '%'].includes(tokens[p])) {
      const op = tokens[p++], r = power();
      if ((op === '/' || op === '%') && r === 0) throw new Error('Division by zero is not allowed.');
      n = op === '*' ? n * r : op === '/' ? n / r : n % r;
    }
    return n;
  }
  function sum() {
    let n = product();
    while (tokens[p] === '+' || tokens[p] === '-') { const op = tokens[p++], r = product(); n = op === '+' ? n + r : n - r; }
    return n;
  }
  const result = sum();
  if (p !== tokens.length || !Number.isFinite(result)) throw new Error('Invalid or out-of-range expression.');
  return result;
}

// 1-20: moderation and channel administration
add(new SlashCommandBuilder().setName('clear').setDescription('Delete a number of recent messages.').setDefaultMemberPermissions(P.ManageMessages)
  .addIntegerOption(o => o.setName('amount').setDescription('Number of messages (1-100)').setMinValue(1).setMaxValue(100).setRequired(true)),
async i => {
  if (typeof i.channel?.bulkDelete !== 'function') return i.reply({ content: 'This command only works in a text channel.', ephemeral: true });
  const result = await i.channel.bulkDelete(i.options.getInteger('amount', true), true);
  await i.reply({ content: 'Deleted ' + result.size + ' recent message(s). Messages older than 14 days are skipped.', ephemeral: true });
});

add(new SlashCommandBuilder().setName('purge-user').setDescription('Delete recent messages from one member.').setDefaultMemberPermissions(P.ManageMessages)
  .addUserOption(o => o.setName('user').setDescription('Member').setRequired(true))
  .addIntegerOption(o => o.setName('amount').setDescription('Messages to inspect (1-100)').setMinValue(1).setMaxValue(100).setRequired(true)),
async i => {
  if (typeof i.channel?.bulkDelete !== 'function') return i.reply({ content: 'This command only works in a text channel.', ephemeral: true });
  const user = i.options.getUser('user', true), fetched = await i.channel.messages.fetch({ limit: i.options.getInteger('amount', true) });
  const deleted = await i.channel.bulkDelete(fetched.filter(m => m.author.id === user.id), true);
  await i.reply({ content: 'Deleted ' + deleted.size + ' recent message(s) from ' + user.tag + '.', ephemeral: true });
});

add(new SlashCommandBuilder().setName('purge-bots').setDescription('Delete recent messages sent by bots.').setDefaultMemberPermissions(P.ManageMessages)
  .addIntegerOption(o => o.setName('amount').setDescription('Messages to inspect (1-100)').setMinValue(1).setMaxValue(100).setRequired(true)),
async i => {
  if (typeof i.channel?.bulkDelete !== 'function') return i.reply({ content: 'This command only works in a text channel.', ephemeral: true });
  const fetched = await i.channel.messages.fetch({ limit: i.options.getInteger('amount', true) });
  const deleted = await i.channel.bulkDelete(fetched.filter(m => m.author.bot), true);
  await i.reply({ content: 'Deleted ' + deleted.size + ' recent bot message(s).', ephemeral: true });
});

add(new SlashCommandBuilder().setName('slowmode').setDescription('Set the current channel slowmode.').setDefaultMemberPermissions(P.ManageChannels)
  .addIntegerOption(o => o.setName('seconds').setDescription('Delay between messages (0-21600)').setMinValue(0).setMaxValue(21600).setRequired(true)),
async i => {
  if (typeof i.channel?.setRateLimitPerUser !== 'function') return i.reply({ content: 'Slowmode is not supported in this channel.', ephemeral: true });
  const seconds = i.options.getInteger('seconds', true);
  await i.channel.setRateLimitPerUser(seconds, 'Changed by ' + i.user.tag);
  await i.reply({ content: seconds ? 'Slowmode set to ' + seconds + ' second(s).' : 'Slowmode disabled.', ephemeral: true });
});

for (const [name, description, key, value] of [
  ['lock', 'Prevent @everyone from sending messages here.', 'SendMessages', false],
  ['unlock', 'Allow @everyone to send messages here again.', 'SendMessages', true],
  ['hide-channel', 'Hide the current channel from @everyone.', 'ViewChannel', false],
  ['unhide-channel', 'Make the current channel visible to @everyone.', 'ViewChannel', true],
]) {
  add(new SlashCommandBuilder().setName(name).setDescription(description).setDefaultMemberPermissions(P.ManageChannels),
  async i => {
    if (!i.channel?.permissionOverwrites) return i.reply({ content: 'This channel does not support permission overwrites.', ephemeral: true });
    await i.channel.permissionOverwrites.edit(i.guild.roles.everyone, { [key]: value }, { reason: 'Changed by ' + i.user.tag });
    await i.reply({ content: name === 'lock' ? 'Channel locked.' : name === 'unlock' ? 'Channel unlocked.' : value ? 'Channel made visible.' : 'Channel hidden.', allowedMentions: { parse: [] } });
  });
}

add(new SlashCommandBuilder().setName('untimeout').setDescription('Remove a member timeout.').setDefaultMemberPermissions(P.ModerateMembers)
  .addUserOption(o => o.setName('user').setDescription('Member').setRequired(true)),
async i => {
  const user = i.options.getUser('user', true), member = await i.guild.members.fetch(user.id).catch(() => null);
  if (!member) return i.reply({ content: 'Member not found.', ephemeral: true });
  if (!member.moderatable) return i.reply({ content: 'I cannot modify that member. Check role hierarchy.', ephemeral: true });
  await member.timeout(null, 'Timeout removed by ' + i.user.tag);
  await i.reply({ content: 'Timeout removed for ' + user.tag + '.' });
});

add(new SlashCommandBuilder().setName('softban').setDescription('Ban and unban a user to remove recent messages.').setDefaultMemberPermissions(P.BanMembers)
  .addUserOption(o => o.setName('user').setDescription('User to softban').setRequired(true))
  .addStringOption(o => o.setName('reason').setDescription('Reason').setMaxLength(400)),
async i => {
  const user = i.options.getUser('user', true), member = await i.guild.members.fetch(user.id).catch(() => null);
  if (member && !member.bannable) return i.reply({ content: 'I cannot ban that member. Check role hierarchy.', ephemeral: true });
  const reason = i.options.getString('reason') || 'No reason provided';
  await i.guild.members.ban(user.id, { deleteMessageSeconds: 86400, reason: 'Softban by ' + i.user.tag + ': ' + reason });
  await i.guild.members.unban(user.id, 'Softban completed by ' + i.user.tag);
  await i.reply({ content: 'Softban completed for ' + user.tag + '. Up to 24 hours of recent messages were removed.' });
});

add(new SlashCommandBuilder().setName('unban').setDescription('Unban a user by Discord ID.').setDefaultMemberPermissions(P.BanMembers)
  .addStringOption(o => o.setName('user_id').setDescription('Discord user ID').setRequired(true))
  .addStringOption(o => o.setName('reason').setDescription('Reason').setMaxLength(400)),
async i => {
  const id = i.options.getString('user_id', true).trim();
  if (!/^\d{17,20}$/.test(id)) return i.reply({ content: 'Enter a valid Discord user ID.', ephemeral: true });
  await i.guild.members.unban(id, i.options.getString('reason') || 'Unbanned by ' + i.user.tag);
  await i.reply({ content: 'User ' + id + ' has been unbanned.' });
});

add(new SlashCommandBuilder().setName('nickname').setDescription('Change a member nickname.').setDefaultMemberPermissions(P.ManageNicknames)
  .addUserOption(o => o.setName('user').setDescription('Member').setRequired(true))
  .addStringOption(o => o.setName('nickname').setDescription('New nickname; omit to reset').setMaxLength(32)),
async i => {
  const user = i.options.getUser('user', true), member = await i.guild.members.fetch(user.id).catch(() => null);
  if (!member) return i.reply({ content: 'Member not found.', ephemeral: true });
  if (!member.manageable) return i.reply({ content: 'I cannot manage that member. Check role hierarchy.', ephemeral: true });
  const nickname = i.options.getString('nickname');
  await member.setNickname(nickname, 'Nickname changed by ' + i.user.tag);
  await i.reply({ content: nickname ? 'Nickname updated for ' + user.tag + '.' : 'Nickname reset for ' + user.tag + '.' });
});

for (const [name, description, addRole] of [
  ['role-add', 'Give a role to a member.', true],
  ['role-remove', 'Remove a role from a member.', false],
]) {
  add(new SlashCommandBuilder().setName(name).setDescription(description).setDefaultMemberPermissions(P.ManageRoles)
    .addUserOption(o => o.setName('user').setDescription('Member').setRequired(true))
    .addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)),
  async i => {
    const user = i.options.getUser('user', true), role = i.options.getRole('role', true);
    const member = await i.guild.members.fetch(user.id).catch(() => null);
    if (!member) return i.reply({ content: 'Member not found.', ephemeral: true });
    if (!role.editable) return i.reply({ content: 'I cannot manage that role. Move my bot role above it.', ephemeral: true });
    if (addRole) await member.roles.add(role, 'Role added by ' + i.user.tag);
    else await member.roles.remove(role, 'Role removed by ' + i.user.tag);
    await i.reply({ content: (addRole ? 'Added ' : 'Removed ') + role.name + (addRole ? ' to ' : ' from ') + user.tag + '.' });
  });
}

add(new SlashCommandBuilder().setName('role-create').setDescription('Create a server role.').setDefaultMemberPermissions(P.ManageRoles)
  .addStringOption(o => o.setName('name').setDescription('Role name').setRequired(true).setMaxLength(100))
  .addStringOption(o => o.setName('color').setDescription('Hex colour such as #5865F2')),
async i => {
  const color = i.options.getString('color');
  if (color && !/^#?[0-9a-fA-F]{6}$/.test(color)) return i.reply({ content: 'Use a six-digit hex colour.', ephemeral: true });
  const role = await i.guild.roles.create({ name: i.options.getString('name', true), color: color ? parseInt(color.replace('#', ''), 16) : 0, reason: 'Created by ' + i.user.tag });
  await i.reply({ content: 'Created role ' + role.toString() + '.', allowedMentions: { parse: [] } });
});

add(new SlashCommandBuilder().setName('role-delete').setDescription('Delete a server role.').setDefaultMemberPermissions(P.ManageRoles)
  .addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)),
async i => {
  const role = i.options.getRole('role', true);
  if (!role.editable) return i.reply({ content: 'I cannot delete that role. Check role hierarchy.', ephemeral: true });
  const name = role.name; await role.delete('Deleted by ' + i.user.tag);
  await i.reply({ content: 'Deleted role ' + clean(name, 100) + '.' });
});

add(new SlashCommandBuilder().setName('channel-rename').setDescription('Rename the current channel.').setDefaultMemberPermissions(P.ManageChannels)
  .addStringOption(o => o.setName('name').setDescription('New channel name').setRequired(true).setMaxLength(100)),
async i => {
  if (typeof i.channel?.setName !== 'function') return i.reply({ content: 'This channel cannot be renamed.', ephemeral: true });
  const name = i.options.getString('name', true); await i.channel.setName(name, 'Renamed by ' + i.user.tag);
  await i.reply({ content: 'Channel renamed to ' + clean(name, 100) + '.', ephemeral: true });
});

add(new SlashCommandBuilder().setName('channel-topic').setDescription('Set the current text channel topic.').setDefaultMemberPermissions(P.ManageChannels)
  .addStringOption(o => o.setName('topic').setDescription('New topic; omit to clear').setMaxLength(1024)),
async i => {
  if (typeof i.channel?.setTopic !== 'function') return i.reply({ content: 'This channel does not support a topic.', ephemeral: true });
  const topic = i.options.getString('topic'); await i.channel.setTopic(topic, 'Topic changed by ' + i.user.tag);
  await i.reply({ content: topic ? 'Channel topic updated.' : 'Channel topic cleared.', ephemeral: true });
});

for (const [name, description, pin] of [
  ['pin-message', 'Pin a message by its ID.', true],
  ['unpin-message', 'Unpin a message by its ID.', false],
]) {
  add(new SlashCommandBuilder().setName(name).setDescription(description).setDefaultMemberPermissions(P.ManageMessages)
    .addStringOption(o => o.setName('message_id').setDescription('Message ID').setRequired(true)),
  async i => {
    const id = i.options.getString('message_id', true).trim();
    if (!/^\d{17,20}$/.test(id) || !i.channel?.messages) return i.reply({ content: 'Enter a valid message ID for this channel.', ephemeral: true });
    const message = await i.channel.messages.fetch(id).catch(() => null);
    if (!message) return i.reply({ content: 'Message not found in this channel.', ephemeral: true });
    if (pin) await message.pin('Pinned by ' + i.user.tag); else await message.unpin('Unpinned by ' + i.user.tag);
    await i.reply({ content: pin ? 'Message pinned.' : 'Message unpinned.', ephemeral: true });
  });
}

// 21-26: publishing, polls, suggestions, reports
add(new SlashCommandBuilder().setName('announce').setDescription('Publish an announcement embed.').setDefaultMemberPermissions(P.ManageGuild)
  .addStringOption(o => o.setName('title').setDescription('Title').setRequired(true).setMaxLength(256))
  .addStringOption(o => o.setName('message').setDescription('Announcement text').setRequired(true).setMaxLength(3500))
  .addChannelOption(o => o.setName('channel').setDescription('Destination text channel').addChannelTypes(ChannelType.GuildText)),
async i => {
  const channel = i.options.getChannel('channel') || i.channel;
  if (!textChannel(channel)) return i.reply({ content: 'Choose a text channel.', ephemeral: true });
  const embed = new EmbedBuilder().setColor(0x5865f2).setTitle(clean(i.options.getString('title', true), 256))
    .setDescription(clean(i.options.getString('message', true), 3500)).setFooter({ text: 'Announcement by ' + i.user.tag }).setTimestamp();
  await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  await i.reply({ content: 'Announcement published in ' + channel.toString() + '.', ephemeral: true });
});

add(new SlashCommandBuilder().setName('say').setDescription('Send a message as Moody.').setDefaultMemberPermissions(P.ManageMessages)
  .addStringOption(o => o.setName('message').setDescription('Message').setRequired(true).setMaxLength(1800)),
async i => {
  await i.channel.send({ content: clean(i.options.getString('message', true)), allowedMentions: { parse: [] } });
  await i.reply({ content: 'Message sent.', ephemeral: true });
});

add(new SlashCommandBuilder().setName('embed').setDescription('Create a simple embed.').setDefaultMemberPermissions(P.ManageMessages)
  .addStringOption(o => o.setName('title').setDescription('Embed title').setRequired(true).setMaxLength(256))
  .addStringOption(o => o.setName('description').setDescription('Embed text').setRequired(true).setMaxLength(3500))
  .addStringOption(o => o.setName('color').setDescription('Hex colour such as #5865F2')),
async i => {
  const color = i.options.getString('color');
  if (color && !/^#?[0-9a-fA-F]{6}$/.test(color)) return i.reply({ content: 'Use a six-digit hex colour.', ephemeral: true });
  const embed = new EmbedBuilder().setTitle(clean(i.options.getString('title', true), 256))
    .setDescription(clean(i.options.getString('description', true), 3500))
    .setColor(color ? parseInt(color.replace('#', ''), 16) : 0x5865f2).setFooter({ text: 'Created by ' + i.user.tag }).setTimestamp();
  await i.channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  await i.reply({ content: 'Embed published.', ephemeral: true });
});

add(new SlashCommandBuilder().setName('poll').setDescription('Create a simple yes/no poll.')
  .addStringOption(o => o.setName('question').setDescription('Poll question').setRequired(true).setMaxLength(250)),
async i => {
  const question = clean(i.options.getString('question', true), 250);
  const embed = new EmbedBuilder().setColor(0x57f287).setTitle('Poll: ' + question).setDescription('React with 👍 for Yes or 👎 for No.')
    .setFooter({ text: 'Poll by ' + i.user.tag });
  const message = await i.channel.send({ embeds: [embed] }); await message.react('👍'); await message.react('👎');
  await i.reply({ content: 'Poll created: ' + message.url, ephemeral: true });
});

add(new SlashCommandBuilder().setName('suggest').setDescription('Post a suggestion to a channel.')
  .addStringOption(o => o.setName('suggestion').setDescription('Your suggestion').setRequired(true).setMaxLength(1500))
  .addChannelOption(o => o.setName('channel').setDescription('Suggestion channel').addChannelTypes(ChannelType.GuildText)),
async i => {
  const channel = i.options.getChannel('channel') || i.channel;
  if (!textChannel(channel)) return i.reply({ content: 'Choose a text channel.', ephemeral: true });
  const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('New suggestion')
    .setDescription(clean(i.options.getString('suggestion', true), 1500)).setFooter({ text: 'Suggested by ' + i.user.tag }).setTimestamp();
  const message = await channel.send({ embeds: [embed] }); await message.react('👍'); await message.react('👎');
  await i.reply({ content: 'Suggestion posted in ' + channel.toString() + '.', ephemeral: true });
});

add(new SlashCommandBuilder().setName('report').setDescription('Send a member report to a moderator channel.')
  .addUserOption(o => o.setName('user').setDescription('Reported member').setRequired(true))
  .addStringOption(o => o.setName('reason').setDescription('Report details').setRequired(true).setMaxLength(1500))
  .addChannelOption(o => o.setName('channel').setDescription('Private moderator report channel').addChannelTypes(ChannelType.GuildText).setRequired(true)),
async i => {
  const target = i.options.getUser('user', true), channel = i.options.getChannel('channel', true);
  const embed = new EmbedBuilder().setColor(0xed4245).setTitle('Member report').addFields(
    { name: 'Reported user', value: target.tag + ' (' + target.id + ')' },
    { name: 'Reported by', value: i.user.tag + ' (' + i.user.id + ')' },
    { name: 'Reason', value: clean(i.options.getString('reason', true), 1500) },
  ).setTimestamp();
  await channel.send({ embeds: [embed] }); await i.reply({ content: 'Your report has been sent to the moderator team.', ephemeral: true });
});

// 27-48: profile, server and channel information
add(new SlashCommandBuilder().setName('avatar').setDescription('Show a member avatar.')
  .addUserOption(o => o.setName('user').setDescription('Member')),
async i => {
  const user = i.options.getUser('user') || i.user, url = user.displayAvatarURL({ size: 1024, extension: 'png' });
  await i.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(user.tag || user.username).setImage(url).setURL(url)] });
});

add(new SlashCommandBuilder().setName('banner').setDescription('Show a user profile banner.')
  .addUserOption(o => o.setName('user').setDescription('User')),
async i => {
  const user = await (i.options.getUser('user') || i.user).fetch(), url = user.bannerURL({ size: 1024 });
  if (!url) return i.reply({ content: 'This user has no visible profile banner.', ephemeral: true });
  await i.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('Profile banner').setImage(url)] });
});

add(new SlashCommandBuilder().setName('server-icon').setDescription('Show this server icon.'),
async i => {
  const url = i.guild.iconURL({ size: 1024 });
  if (!url) return i.reply({ content: 'This server has no icon.', ephemeral: true });
  await i.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(i.guild.name + ' icon').setImage(url)] });
});

add(new SlashCommandBuilder().setName('role-info').setDescription('Show details about a server role.')
  .addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)),
async i => {
  const role = i.options.getRole('role', true);
  const embed = new EmbedBuilder().setColor(role.color || 0x5865f2).setTitle('Role: ' + role.name).addFields(
    { name: 'ID', value: role.id, inline: true }, { name: 'Members (cached)', value: String(role.members.size), inline: true },
    { name: 'Position', value: String(role.position), inline: true }, { name: 'Mentionable', value: role.mentionable ? 'Yes' : 'No', inline: true },
    { name: 'Hoisted', value: role.hoist ? 'Yes' : 'No', inline: true }, { name: 'Created', value: '<t:' + Math.floor(role.createdTimestamp / 1000) + ':D>', inline: true },
  ).setTimestamp();
  await i.reply({ embeds: [embed] });
});

add(new SlashCommandBuilder().setName('channel-info').setDescription('Show details about a channel.')
  .addChannelOption(o => o.setName('channel').setDescription('Channel')),
async i => {
  const c = i.options.getChannel('channel') || i.channel;
  const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('Channel: #' + (c.name || 'unknown')).addFields(
    { name: 'ID', value: c.id, inline: true }, { name: 'Type', value: String(c.type), inline: true },
    { name: 'Created', value: '<t:' + Math.floor(c.createdTimestamp / 1000) + ':D>', inline: true },
  );
  if (c.topic) embed.addFields({ name: 'Topic', value: clean(c.topic, 1024) });
  await i.reply({ embeds: [embed] });
});

add(new SlashCommandBuilder().setName('emoji-info').setDescription('Look up a custom server emoji by name or markup.')
  .addStringOption(o => o.setName('emoji').setDescription('Emoji name or markup').setRequired(true)),
async i => {
  const query = i.options.getString('emoji', true), match = query.match(/<a?:(\w+):(\d+)>/), id = match ? match[2] : query;
  const emoji = i.guild.emojis.cache.get(id) || i.guild.emojis.cache.find(e => e.name.toLowerCase() === query.toLowerCase());
  if (!emoji) return i.reply({ content: 'Custom emoji not found in this server.', ephemeral: true });
  const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('Emoji: ' + emoji.name).addFields(
    { name: 'ID', value: emoji.id, inline: true }, { name: 'Animated', value: emoji.animated ? 'Yes' : 'No', inline: true },
    { name: 'Available', value: emoji.available ? 'Yes' : 'No', inline: true },
  ).setImage(emoji.imageURL({ size: 256 }));
  await i.reply({ embeds: [embed] });
});

add(new SlashCommandBuilder().setName('bot-info').setDescription('Show information about Moody.'),
async i => {
  const c = i.client;
  const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('Moody Bot').setThumbnail(c.user.displayAvatarURL({ size: 256 }))
    .setDescription('Open-source Discord moderation bot built with Node.js, discord.js and SQLite.')
    .addFields({ name: 'Servers', value: String(c.guilds.cache.size), inline: true }, { name: 'Users cached', value: String(c.users.cache.size), inline: true },
      { name: 'Discord.js', value: require('discord.js').version, inline: true }).setURL('https://github.com/Detrixer/moody-bot');
  await i.reply({ embeds: [embed] });
});

add(new SlashCommandBuilder().setName('uptime').setDescription('Show how long Moody has been online.'),
async i => i.reply({ content: 'Moody has been online for ' + duration(i.client.uptime || 0) + '.' }));

add(new SlashCommandBuilder().setName('member-count').setDescription('Show the server member count.'),
async i => i.reply({ content: 'This server has ' + i.guild.memberCount + ' member(s).' }));

add(new SlashCommandBuilder().setName('server-stats').setDescription('Show server statistics.'),
async i => {
  const g = i.guild;
  const embed = new EmbedBuilder().setColor(0x5865f2).setTitle(g.name + ' statistics').addFields(
    { name: 'Members', value: String(g.memberCount), inline: true }, { name: 'Channels', value: String(g.channels.cache.size), inline: true },
    { name: 'Roles', value: String(g.roles.cache.size), inline: true }, { name: 'Emojis', value: String(g.emojis.cache.size), inline: true },
    { name: 'Boost level', value: String(g.premiumTier), inline: true }, { name: 'Boosts', value: String(g.premiumSubscriptionCount || 0), inline: true },
  ).setTimestamp();
  await i.reply({ embeds: [embed] });
});

add(new SlashCommandBuilder().setName('list-roles').setDescription('List the server roles.'),
async i => {
  const roles = i.guild.roles.cache.filter(r => r.id !== i.guild.id).sort((a, b) => b.position - a.position).map(r => r.toString());
  await i.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('Server roles').setDescription(roles.join(', ').slice(0, 3900) || 'No roles found.')] });
});

add(new SlashCommandBuilder().setName('list-channels').setDescription('List server channels.'),
async i => {
  const list = i.guild.channels.cache.sort((a, b) => a.rawPosition - b.rawPosition).map(c => c.toString() + ' (' + c.type + ')');
  await i.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('Server channels').setDescription(list.join('\n').slice(0, 3900) || 'No channels found.')] });
});

add(new SlashCommandBuilder().setName('server-invites').setDescription('List active server invites.').setDefaultMemberPermissions(P.ManageGuild),
async i => {
  const invites = await i.guild.invites.fetch();
  const lines = invites.map(inv => inv.code + ' • uses: ' + (inv.uses ?? 0) + ' • expires: ' + (inv.expiresAt ? inv.expiresAt.toISOString() : 'never')).slice(0, 20);
  await i.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('Active server invites').setDescription(lines.join('\n').slice(0, 3900) || 'No active invites found.')], ephemeral: true });
});

add(new SlashCommandBuilder().setName('timestamp').setDescription('Convert a date/time into Discord timestamps.')
  .addStringOption(o => o.setName('date').setDescription('ISO date, e.g. 2026-12-25T18:30:00+01:00').setRequired(true)),
async i => {
  const d = new Date(i.options.getString('date', true));
  if (Number.isNaN(d.getTime())) return i.reply({ content: 'Date not recognized. Use ISO format, e.g. 2026-12-25T18:30:00+01:00.', ephemeral: true });
  const t = Math.floor(d.getTime() / 1000);
  await i.reply({ content: 'Full: <t:' + t + ':F>\nTime: <t:' + t + ':t>\nDate: <t:' + t + ':d>\nRelative: <t:' + t + ':R>\n\nTimestamp: <t:' + t + ':F>' });
});

add(new SlashCommandBuilder().setName('role-members').setDescription('Show cached members who have a role.')
  .addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)),
async i => {
  const role = i.options.getRole('role', true), members = role.members.map(m => m.user.tag);
  const body = members.length ? members.slice(0, 40).join('\n') : 'No cached members found. This result uses the current member cache.';
  await i.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('Members with ' + role.name).setDescription(body.slice(0, 3900)).setFooter({ text: members.length + ' cached member(s)' })], ephemeral: true });
});

add(new SlashCommandBuilder().setName('member-roles').setDescription('List the roles of a member.')
  .addUserOption(o => o.setName('user').setDescription('Member')),
async i => {
  const user = i.options.getUser('user') || i.user, member = await i.guild.members.fetch(user.id).catch(() => null);
  if (!member) return i.reply({ content: 'Member not found.', ephemeral: true });
  const roles = member.roles.cache.filter(r => r.id !== i.guild.id).sort((a, b) => b.position - a.position).map(r => r.toString());
  await i.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('Roles for ' + user.tag).setDescription(roles.join(', ').slice(0, 3900) || 'No roles.')] });
});

add(new SlashCommandBuilder().setName('permissions').setDescription('Show a member server permissions.')
  .addUserOption(o => o.setName('user').setDescription('Member')),
async i => {
  const user = i.options.getUser('user') || i.user, member = await i.guild.members.fetch(user.id).catch(() => null);
  if (!member) return i.reply({ content: 'Member not found.', ephemeral: true });
  const list = member.permissions.toArray().map(p => p).join(', ') || 'No permissions.';
  await i.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('Permissions: ' + user.tag).setDescription(list.slice(0, 3900))], ephemeral: true });
});

add(new SlashCommandBuilder().setName('server-created').setDescription('Show when this server was created.'),
async i => i.reply({ content: 'This server was created <t:' + Math.floor(i.guild.createdTimestamp / 1000) + ':F>.' }));

add(new SlashCommandBuilder().setName('user-created').setDescription('Show when a Discord account was created.')
  .addUserOption(o => o.setName('user').setDescription('User')),
async i => {
  const user = i.options.getUser('user') || i.user, t = Math.floor(user.createdTimestamp / 1000);
  await i.reply({ content: user.tag + ' created their account <t:' + t + ':F> (<t:' + t + ':R>).' });
});

add(new SlashCommandBuilder().setName('user-id').setDescription('Show a user Discord ID.')
  .addUserOption(o => o.setName('user').setDescription('User')),
async i => i.reply({ content: 'User ID: ' + (i.options.getUser('user') || i.user).id, ephemeral: true }));

add(new SlashCommandBuilder().setName('channel-id').setDescription('Show a channel ID.')
  .addChannelOption(o => o.setName('channel').setDescription('Channel')),
async i => i.reply({ content: 'Channel ID: ' + (i.options.getChannel('channel') || i.channel).id, ephemeral: true }));

add(new SlashCommandBuilder().setName('emoji-list').setDescription('List custom emojis in this server.'),
async i => {
  const emojis = i.guild.emojis.cache.map(e => e.toString() + ' :' + e.name + ':');
  await i.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('Server emojis').setDescription(emojis.join('\n').slice(0, 3900) || 'No custom emojis found.')], ephemeral: true });
});

// 49-59: entertainment and productivity
add(new SlashCommandBuilder().setName('coinflip').setDescription('Flip a coin.'),
async i => i.reply({ content: 'The coin landed on ' + (Math.random() < 0.5 ? 'Heads' : 'Tails') + '.' }));

add(new SlashCommandBuilder().setName('roll').setDescription('Roll one or more dice.')
  .addIntegerOption(o => o.setName('sides').setDescription('Sides per die (2-1000)').setMinValue(2).setMaxValue(1000))
  .addIntegerOption(o => o.setName('dice').setDescription('Number of dice (1-10)').setMinValue(1).setMaxValue(10)),
async i => {
  const sides = i.options.getInteger('sides') || 6, count = i.options.getInteger('dice') || 1;
  const values = Array.from({ length: count }, () => randomInt(1, sides));
  await i.reply({ content: values.join(' + ') + ' = ' + values.reduce((a, b) => a + b, 0) });
});

add(new SlashCommandBuilder().setName('8ball').setDescription('Ask Moody a yes-or-no question.')
  .addStringOption(o => o.setName('question').setDescription('Your question').setRequired(true).setMaxLength(300)),
async i => {
  const answers = ['Definitely.', 'It is certain.', 'Without a doubt.', 'Most likely.', 'The signs point to yes.', 'Ask again later.', 'Cannot predict that right now.', 'Probably not.', 'Very doubtful.', 'Absolutely not.'];
  await i.reply({ content: 'Question: ' + clean(i.options.getString('question', true), 300) + '\n' + answers[randomInt(0, answers.length - 1)] });
});

add(new SlashCommandBuilder().setName('choose').setDescription('Choose randomly from options separated by |.')
  .addStringOption(o => o.setName('options').setDescription('Example: pizza | sushi | pasta').setRequired(true).setMaxLength(1000)),
async i => {
  const options = i.options.getString('options', true).split('|').map(s => s.trim()).filter(Boolean);
  if (options.length < 2) return i.reply({ content: 'Provide at least two options separated by |.', ephemeral: true });
  if (options.length > 25) return i.reply({ content: 'Use no more than 25 options.', ephemeral: true });
  await i.reply({ content: 'I choose: ' + clean(options[randomInt(0, options.length - 1)], 200) });
});

add(new SlashCommandBuilder().setName('reverse').setDescription('Reverse a text string.')
  .addStringOption(o => o.setName('text').setDescription('Text to reverse').setRequired(true).setMaxLength(1500)),
async i => i.reply({ content: clean(Array.from(i.options.getString('text', true)).reverse().join(''), 1800) }));

add(new SlashCommandBuilder().setName('mock').setDescription('Convert text to alternating upper and lower case.')
  .addStringOption(o => o.setName('text').setDescription('Text to convert').setRequired(true).setMaxLength(1000)),
async i => i.reply({ content: clean(Array.from(i.options.getString('text', true)).map((c, n) => n % 2 ? c.toLowerCase() : c.toUpperCase()).join(''), 1500) }));

add(new SlashCommandBuilder().setName('rate').setDescription('Give something a playful random rating out of 10.')
  .addStringOption(o => o.setName('thing').setDescription('What should Moody rate?').setRequired(true).setMaxLength(200)),
async i => i.reply({ content: 'I rate ' + clean(i.options.getString('thing', true), 200) + ' a ' + randomInt(0, 10) + '/10.' }));

add(new SlashCommandBuilder().setName('ship').setDescription('Calculate a playful compatibility score for two users.')
  .addUserOption(o => o.setName('user1').setDescription('First user').setRequired(true))
  .addUserOption(o => o.setName('user2').setDescription('Second user').setRequired(true)),
async i => {
  const one = i.options.getUser('user1', true), two = i.options.getUser('user2', true);
  await i.reply({ content: one.username + ' + ' + two.username + ': ' + randomInt(0, 100) + '% compatibility. Just for fun!' });
});

add(new SlashCommandBuilder().setName('color').setDescription('Preview a six-digit hex colour.')
  .addStringOption(o => o.setName('hex').setDescription('Colour such as #5865F2').setRequired(true)),
async i => {
  const input = i.options.getString('hex', true).trim();
  if (!/^#?[0-9a-fA-F]{6}$/.test(input)) return i.reply({ content: 'Enter a six-digit hex colour such as #5865F2.', ephemeral: true });
  const hex = input.startsWith('#') ? input : '#' + input;
  await i.reply({ embeds: [new EmbedBuilder().setColor(parseInt(hex.slice(1), 16)).setTitle('Colour ' + hex.toUpperCase()).setDescription('Hex: ' + hex.toUpperCase())] });
});

add(new SlashCommandBuilder().setName('calculate').setDescription('Calculate basic arithmetic safely.')
  .addStringOption(o => o.setName('expression').setDescription('Example: (12 + 8) * 3 / 2').setRequired(true).setMaxLength(100)),
async i => {
  try { await i.reply({ content: 'Result: ' + calculate(i.options.getString('expression', true)) }); }
  catch (error) { await i.reply({ content: error.message, ephemeral: true }); }
});

add(new SlashCommandBuilder().setName('remind').setDescription('Send yourself a reminder in a number of minutes.')
  .addIntegerOption(o => o.setName('minutes').setDescription('Delay in minutes (1-1440)').setMinValue(1).setMaxValue(1440).setRequired(true))
  .addStringOption(o => o.setName('message').setDescription('Reminder text').setRequired(true).setMaxLength(500)),
async i => {
  const minutes = i.options.getInteger('minutes', true), message = clean(i.options.getString('message', true), 500);
  await i.reply({ content: 'Reminder set for ' + minutes + ' minute(s). I will try to DM you when due. Reminders are in memory and are lost if Moody restarts.', ephemeral: true });
  const timer = setTimeout(() => { i.user.send('Reminder: ' + message).catch(() => {}); }, minutes * 60 * 1000);
  if (typeof timer.unref === 'function') timer.unref();
});

module.exports = commands;
