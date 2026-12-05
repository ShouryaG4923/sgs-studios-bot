"use strict";

const { ContainerBuilder, Events } = require("discord.js");
const { BRAND } = require("../config");
const store = require("../data");
const ui = require("../ui");
const { logError } = require("../logging");

module.exports = {
  name: Events.GuildMemberAdd,

  async execute(member) {
    try {
      if (member.user.bot) return;
      const layout = store.layout();
      const customerRoleId = layout?.roles?.customer;
      if (customerRoleId) {
        const role = member.guild.roles.cache.get(customerRoleId);
        if (role) await member.roles.add(role, "Automatic customer role").catch(() => null);
      }

      const channelId = layout?.channels?.welcome;
      if (!channelId) return;
      const channel = await member.guild.channels.fetch(channelId).catch(() => null);
      if (!channel?.isTextBased()) return;

      const verifyChannel = layout?.channels?.verify;
      const container = new ContainerBuilder().setAccentColor(BRAND.color);
      container.addTextDisplayComponents(
        ui.text(
          [
            `## Welcome to ${member.guild.name}, ${member}!`,
            verifyChannel
              ? `Verify your Roblox username in <#${verifyChannel}> to unlock orders.`
              : "Verify your Roblox username to unlock orders.",
            "",
            "Then pick a service in the order panel and a designer will take it from there.",
          ].join("\n")
        )
      );
      container.addTextDisplayComponents(ui.text(ui.footer()));
      container.addMediaGalleryComponents(ui.footerGallery());

      await channel.send(
        ui.payload(container, {
          allowedMentions: { users: [member.id] },
        })
      );
    } catch (error) {
      logError("guildMemberAdd", error);
    }
  },
};
