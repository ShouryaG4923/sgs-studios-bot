"use strict";

const { ChannelType, PermissionFlagsBits } = require("discord.js");
const { LAYOUT, ROLE_NAMES } = require("../config");
const store = require("../data");
const ui = require("../ui");

const ROLE_STYLES = Object.freeze({
  [ROLE_NAMES.founder]: { color: 0xe81d1e, hoist: true, mentionable: false },
  [ROLE_NAMES.management]: { color: 0x3b82f6, hoist: true, mentionable: false },
  [ROLE_NAMES.designer]: { color: 0xa855f7, hoist: true, mentionable: false },
  [ROLE_NAMES.verified]: { color: 0x22c55e, hoist: true, mentionable: false },
  [ROLE_NAMES.customer]: { color: 0x6b7280, hoist: false, mentionable: false },
});

const P = PermissionFlagsBits;

const READ_ALLOW = [P.ViewChannel, P.ReadMessageHistory];
const OPEN_ALLOW = [
  P.ViewChannel,
  P.ReadMessageHistory,
  P.SendMessages,
  P.AttachFiles,
  P.AddReactions,
  P.UseExternalEmojis,
];
const STAFF_ALLOW = [
  P.ViewChannel,
  P.ReadMessageHistory,
  P.SendMessages,
  P.AttachFiles,
  P.AddReactions,
  P.UseExternalEmojis,
  P.ManageMessages,
  P.EmbedLinks,
];

function overwrite(id, allow = [], deny = []) {
  return { id, allow, deny };
}

function publicOverwrites(guild, staffRoles, { readOnly = false } = {}) {
  const overwrites = [
    overwrite(guild.roles.everyone.id, readOnly ? READ_ALLOW : OPEN_ALLOW),
  ];
  for (const role of staffRoles) overwrites.push(overwrite(role.id, STAFF_ALLOW));
  return overwrites;
}

function staffOverwrites(guild, staffRoles) {
  return [
    overwrite(guild.roles.everyone.id, [], [P.ViewChannel]),
    ...staffRoles.map(role => overwrite(role.id, STAFF_ALLOW)),
  ];
}

async function ensureRole(guild, name) {
  const style = ROLE_STYLES[name] || {};
  let role = guild.roles.cache.find(item => item.name.toLowerCase() === name.toLowerCase());
  if (role) {
    const patch = {};
    if (style.color !== undefined && role.color !== style.color) patch.color = style.color;
    if (style.hoist !== undefined && role.hoist !== style.hoist) patch.hoist = style.hoist;
    if (style.mentionable !== undefined && role.mentionable !== style.mentionable) {
      patch.mentionable = style.mentionable;
    }
    if (Object.keys(patch).length) await role.edit(patch).catch(() => null);
    return role;
  }
  return guild.roles.create({ name, ...style, reason: "SG's Studios setup" });
}

async function ensureCategory(guild, name, overwrites) {
  let category = guild.channels.cache.find(
    channel => channel.type === ChannelType.GuildCategory && channel.name === name
  );
  if (category) {
    await category.permissionOverwrites.set(overwrites).catch(() => null);
    return category;
  }
  category = await guild.channels.create({
    name,
    type: ChannelType.GuildCategory,
    permissionOverwrites: overwrites,
    reason: "SG's Studios setup",
  });
  return category;
}

async function ensureTextChannel(guild, name, parent, overwrites, topic) {
  let channel = guild.channels.cache.find(
    item => item.type === ChannelType.GuildText && item.name.toLowerCase() === name.toLowerCase()
  );

  if (channel) {
    if (parent && channel.parentId !== parent.id) {
      await channel.setParent(parent.id, { lockPermissions: false }).catch(() => null);
    }
    await channel.permissionOverwrites.set(overwrites).catch(() => null);
    if (topic && channel.topic !== topic) await channel.setTopic(topic).catch(() => null);
    return channel;
  }

  channel = await guild.channels.create({
    name,
    type: ChannelType.GuildText,
    parent: parent?.id,
    topic,
    permissionOverwrites: overwrites,
    reason: "SG's Studios setup",
  });
  return channel;
}

async function upsertPanel(channel, key, payload) {
  const existing = store.panel(key);
  if (existing?.messageId && existing.channelId === channel.id) {
    const message = await channel.messages.fetch(existing.messageId).catch(() => null);
    if (message) {
      await message.edit({
        components: payload.components,
        allowedMentions: payload.allowedMentions,
      });
      return message;
    }
  }

  const message = await channel.send(payload);
  store.setPanel(key, { channelId: channel.id, messageId: message.id });
  return message;
}

async function postPanels(guild) {
  const layout = store.layout();
  if (!layout?.channels) {
    throw new Error("Run `/setup` before posting panels.");
  }

  const statusMap = store.serviceStatus();
  const channels = layout.channels;
  const posted = [];

  const definitions = [
    ["dashboard", channels.dashboard, ui.dashboardPanel(layout, statusMap)],
    ["order", channels.orderHere, ui.orderPanel(layout, statusMap)],
    ["verify", channels.verify, ui.verifyPanel()],
    ["review", channels.reviews, ui.reviewPanel()],
    ["status", channels.orderStatus, ui.statusBoard(statusMap)],
  ];

  for (const [key, channelId, payload] of definitions) {
    if (!channelId) continue;
    const channel = await guild.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased()) continue;
    await upsertPanel(channel, key, payload);
    posted.push(key);
  }

  return posted;
}

async function setupGuild(guild) {
  const roles = {
    founder: await ensureRole(guild, ROLE_NAMES.founder),
    management: await ensureRole(guild, ROLE_NAMES.management),
    designer: await ensureRole(guild, ROLE_NAMES.designer),
    verified: await ensureRole(guild, ROLE_NAMES.verified),
    customer: await ensureRole(guild, ROLE_NAMES.customer),
  };
  const staffRoles = [roles.founder, roles.management, roles.designer];

  const categories = {
    information: await ensureCategory(
      guild,
      LAYOUT.categories.information,
      publicOverwrites(guild, staffRoles, { readOnly: true })
    ),
    studio: await ensureCategory(
      guild,
      LAYOUT.categories.studio,
      publicOverwrites(guild, staffRoles)
    ),
    community: await ensureCategory(
      guild,
      LAYOUT.categories.community,
      publicOverwrites(guild, staffRoles)
    ),
    staff: await ensureCategory(
      guild,
      LAYOUT.categories.staff,
      staffOverwrites(guild, staffRoles)
    ),
    orders: await ensureCategory(
      guild,
      LAYOUT.categories.orders,
      staffOverwrites(guild, staffRoles)
    ),
  };

  const channels = {};
  const definitions = [
    ["welcome", LAYOUT.channels.welcome, categories.information, true, "Welcome to SG's Studios."],
    ["announcements", LAYOUT.channels.announcements, categories.information, true, "Studio announcements."],
    ["rules", LAYOUT.channels.rules, categories.information, true, "Server rules."],
    ["dashboard", LAYOUT.channels.dashboard, categories.studio, true, "Start here — verify and order."],
    ["verify", LAYOUT.channels.verify, categories.studio, true, "Verify your Roblox username."],
    ["orderHere", LAYOUT.channels.orderHere, categories.studio, true, "Pick a service and open an order."],
    ["orderStatus", LAYOUT.channels.orderStatus, categories.studio, true, "Live service availability."],
    ["reviews", LAYOUT.channels.reviews, categories.studio, true, "Customer reviews."],
    ["vouch", LAYOUT.channels.vouch, categories.studio, false, "Share your order and vouch."],
    ["general", LAYOUT.channels.general, categories.community, false, "General chat."],
    ["media", LAYOUT.channels.media, categories.community, false, "Share your designs and fits."],
    ["suggestions", LAYOUT.channels.suggestions, categories.community, false, "Suggestions for the studio."],
    ["staffChat", LAYOUT.channels.staffChat, categories.staff, true, "Staff chat."],
    ["orderLogs", LAYOUT.channels.orderLogs, categories.staff, true, "Order activity log."],
    ["botLogs", LAYOUT.channels.botLogs, categories.staff, true, "Bot and verification logs."],
  ];

  for (const [key, name, parent, readOnly, topic] of definitions) {
    channels[key] = await ensureTextChannel(
      guild,
      name,
      parent,
      parent.id === categories.staff.id
        ? staffOverwrites(guild, staffRoles)
        : publicOverwrites(guild, staffRoles, { readOnly }),
      topic
    );
  }

  const layout = {
    roles: {
      founder: roles.founder.id,
      management: roles.management.id,
      designer: roles.designer.id,
      verified: roles.verified.id,
      customer: roles.customer.id,
    },
    categories: {
      information: categories.information.id,
      studio: categories.studio.id,
      community: categories.community.id,
      staff: categories.staff.id,
      orders: categories.orders.id,
    },
    channels: Object.fromEntries(Object.entries(channels).map(([key, channel]) => [key, channel.id])),
  };

  store.setLayout(layout);
  const panels = await postPanels(guild);

  return {
    roles: Object.values(ROLE_NAMES),
    channels: Object.values(channels),
    panels,
  };
}

module.exports = {
  setupGuild,
  postPanels,
  upsertPanel,
};
