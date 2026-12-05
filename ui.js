"use strict";

const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require("discord.js");

const { BRAND, EMOJI, GUILD_ID, SERVICES, SERVICE_STATUS } = require("./config");

const V2_FLAGS = MessageFlags.IsComponentsV2;

function payload(container, extra = {}) {
  return {
    components: [container],
    flags: V2_FLAGS,
    allowedMentions: { parse: [] },
    ...extra,
  };
}

function ephemeral(container, extra = {}) {
  return {
    components: [container],
    flags: V2_FLAGS | MessageFlags.Ephemeral,
    allowedMentions: { parse: [] },
    ...extra,
  };
}

function asEphemeral(message) {
  return { ...message, flags: (message.flags || 0) | MessageFlags.Ephemeral };
}

function divider() {
  return new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small);
}

function text(content) {
  return new TextDisplayBuilder().setContent(content);
}

function row(...components) {
  return new ActionRowBuilder().addComponents(...components);
}

function button(customId, label, style = ButtonStyle.Secondary, opts = {}) {
  const builder = new ButtonBuilder()
    .setCustomId(customId)
    .setLabel(label)
    .setStyle(style);
  if (opts.emoji) builder.setEmoji(opts.emoji);
  if (opts.disabled) builder.setDisabled(true);
  return builder;
}

function linkButton(label, url, emoji) {
  const builder = new ButtonBuilder()
    .setLabel(label)
    .setStyle(ButtonStyle.Link)
    .setURL(url);
  if (emoji) builder.setEmoji(emoji);
  return builder;
}

function clean(value, max = 1000) {
  return String(value ?? "").replace(/```/g, "'''").slice(0, max);
}

function money(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value ?? "—");
  return number.toLocaleString("en-US");
}

function stars(rating) {
  const value = Math.max(0, Math.min(5, Number(rating) || 0));
  return "★".repeat(value) + "☆".repeat(5 - value);
}

function pad(number) {
  return String(Number(number) || 0).padStart(4, "0");
}

function timestamp(ms) {
  return `<t:${Math.floor(Number(ms) / 1000)}:f>`;
}

function channelUrl(guildId, channelId) {
  return `https://discord.com/channels/${guildId}/${channelId}`;
}

const STATUS = Object.freeze({
  pending: { label: "Pending", emoji: EMOJI.dot, color: BRAND.amber },
  claimed: { label: "Claimed", emoji: EMOJI.activity, color: BRAND.blue },
  in_progress: { label: "In Progress", emoji: EMOJI.fire, color: BRAND.amber },
  completed: { label: "Completed", emoji: EMOJI.check, color: BRAND.green },
  cancelled: { label: "Cancelled", emoji: EMOJI.cross, color: BRAND.red },
  closed: { label: "Closed", emoji: EMOJI.cross, color: BRAND.dark },
});

function statusMeta(status) {
  return STATUS[status] || STATUS.pending;
}

function bannerGallery() {
  return new MediaGalleryBuilder().addItems(
    new MediaGalleryItemBuilder().setURL(BRAND.banner)
  );
}

function footerGallery() {
  return new MediaGalleryBuilder().addItems(
    new MediaGalleryItemBuilder().setURL(BRAND.footerImage)
  );
}

function section(content, accessory) {
  const builder = new SectionBuilder().addTextDisplayComponents(text(content));
  if (typeof accessory === "string") {
    builder.setThumbnailAccessory(new ThumbnailBuilder().setURL(accessory));
  } else if (accessory?.button) {
    builder.setButtonAccessory(accessory.button);
  } else if (accessory?.thumbnail) {
    builder.setThumbnailAccessory(new ThumbnailBuilder().setURL(accessory.thumbnail));
  }
  return builder;
}

function footer(extra) {
  return `-# ${BRAND.footer}${extra ? ` · ${extra}` : ""}`;
}

function serviceSelect(customId = "sg:order:service") {
  const menu = new StringSelectMenuBuilder()
    .setCustomId(customId)
    .setPlaceholder("Browse our services…")
    .setMinValues(1)
    .setMaxValues(1);
  for (const service of SERVICES) {
    menu.addOptions(
      new StringSelectMenuOptionBuilder()
        .setLabel(service.label)
        .setDescription(service.description.slice(0, 100))
        .setValue(service.key)
        .setEmoji(service.emoji)
    );
  }
  return row(menu);
}

function statusLines(statusMap) {
  const icons = {
    open: EMOJI.active,
    delayed: EMOJI.warning,
    closed: EMOJI.cross,
  };
  return SERVICES.map(service => {
    const status = SERVICE_STATUS[statusMap[service.key]] || SERVICE_STATUS.open;
    return `${icons[statusMap[service.key]] || EMOJI.dot} **${service.label}** · ${status.label}`;
  }).join("\n");
}

/* ------------------------------------------------------------------ panels */

function dashboardPanel(layout, statusMap) {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addMediaGalleryComponents(bannerGallery());
  container.addSectionComponents(
    section(
      [
        `# ${BRAND.name}`,
        `**${BRAND.tagline}**`,
        "Clothing orders — uniforms, shirts, hoodies and full group sets, designed one order at a time.",
      ].join("\n"),
      BRAND.logo
    )
  );
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text(
      [
        `### ${EMOJI.designer} What we design`,
        ...SERVICES.map(service => `${service.emoji} **${service.label}** · ${service.price}`),
      ].join("\n")
    )
  );
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text(
      [
        `### ${EMOJI.info} How it works`,
        "**01** Verify your Roblox username and get the **Verified** role.",
        "**02** Start an order, pick a service and fill in your brief.",
        "**03** A private ticket opens — a designer claims it and keeps you updated.",
        "**04** When it is delivered, leave a review in <#" + (layout?.channels?.reviews || "") + ">.",
      ].join("\n")
    )
  );
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text(`### ${EMOJI.orderstatus} Order status\n${statusLines(statusMap)}`)
  );
  container.addActionRowComponents(
    row(
      button("sg:order:start", "Start Order", ButtonStyle.Success, { emoji: EMOJI.ticket }),
      button("sg:verify:start", "Verify", ButtonStyle.Primary, { emoji: EMOJI.verified }),
      button("sg:prices", "Prices", ButtonStyle.Secondary, { emoji: "💰" }),
      linkButton("Support", BRAND.invite, EMOJI.support)
    )
  );
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

function orderPanel(layout, statusMap) {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addMediaGalleryComponents(bannerGallery());
  container.addTextDisplayComponents(
    text(
      [
        `## ${EMOJI.ticket} Order a Design`,
        "Bring your idea to life. Pick a service below, tell us what you need and we will open a private ticket with a designer.",
        "",
        "-# Verified members only · one order per ticket",
      ].join("\n")
    )
  );
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text(`### ${EMOJI.designer} Pick a service\nChoose the option that fits best — you can add details in the next step.`)
  );
  container.addActionRowComponents(serviceSelect());
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text(`### ${EMOJI.orderstatus} Order status\n${statusLines(statusMap)}\n\n-# Statuses update live from the studio.`)
  );
  container.addActionRowComponents(
    row(
      button("sg:prices", "Prices", ButtonStyle.Secondary, { emoji: "💰" }),
      button("sg:verify:start", "Verify", ButtonStyle.Primary, { emoji: EMOJI.verified }),
      button("sg:status", "Refresh Status", ButtonStyle.Secondary, { emoji: EMOJI.activity })
    )
  );
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

function statusBoard(statusMap) {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addMediaGalleryComponents(bannerGallery());
  container.addTextDisplayComponents(
    text(
      [
        `## ${EMOJI.orderstatus} Order Status`,
        "Current availability for every SG's Studios service.",
        "",
        statusLines(statusMap),
        "",
        `-# Updated ${timestamp(Date.now())} · use \`/status\` to change it`,
      ].join("\n")
    )
  );
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

function verifyPanel() {
  const container = new ContainerBuilder().setAccentColor(BRAND.green);
  container.addMediaGalleryComponents(bannerGallery());
  container.addSectionComponents(
    section(
      [
        `## ${EMOJI.verified} Verification`,
        "Verify your Roblox account to unlock orders and get the **Verified** role.",
        "",
        "**01** Click **Verify Roblox**.",
        "**02** Enter your exact Roblox username.",
        "**03** We check the username and give you the role.",
      ].join("\n"),
      BRAND.logo
    )
  );
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text(
      [
        `### ${EMOJI.info} What we check`,
        "• The Roblox username exists.",
        "• The account is not banned.",
        "",
        "-# Use the username you actually own. Orders are tied to your verification.",
      ].join("\n")
    )
  );
  container.addActionRowComponents(
    row(button("sg:verify:start", "Verify Roblox", ButtonStyle.Success, { emoji: EMOJI.verified }))
  );
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

function reviewPanel() {
  const container = new ContainerBuilder().setAccentColor(BRAND.amber);
  container.addMediaGalleryComponents(bannerGallery());
  container.addSectionComponents(
    section(
      [
        `## ${EMOJI.xmas_star} Reviews`,
        "Ordered from SG's Studios? Share your experience with the community.",
        "",
        "Reviews help other customers and help us keep improving every order.",
      ].join("\n"),
      BRAND.logo
    )
  );
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text(
      [
        `### ${EMOJI.news} How it works`,
        "**01** Click **Leave a Review**.",
        "**02** Pick the completed order you want to review.",
        "**03** Rate it from **1 to 5** and write a short review.",
        "",
        "-# Only completed orders can be reviewed · one review per order",
      ].join("\n")
    )
  );
  container.addActionRowComponents(
    row(button("sg:review:start", "Leave a Review", ButtonStyle.Success, { emoji: EMOJI.xmas_star }))
  );
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

function pricesPanel() {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addMediaGalleryComponents(bannerGallery());
  container.addTextDisplayComponents(
    text(
      [
        "## 💰 Price Guide",
        "Starting prices — the final quote depends on complexity, deadline and references.",
        "",
        ...SERVICES.map(service => `${service.emoji} **${service.label}** · ${service.price}`),
      ].join("\n")
    )
  );
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text("-# Prices are in Robux (R$). Ask in the ticket if you need a custom quote.")
  );
  container.addActionRowComponents(
    row(
      button("sg:order:start", "Start Order", ButtonStyle.Success, { emoji: EMOJI.ticket }),
      button("sg:verify:start", "Verify", ButtonStyle.Primary, { emoji: EMOJI.verified })
    )
  );
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

function servicePickerPanel() {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addTextDisplayComponents(
    text(`## ${EMOJI.ticket} Start an order\nPick the service you need — the next step asks for your brief.`)
  );
  container.addActionRowComponents(serviceSelect());
  container.addTextDisplayComponents(text(footer()));
  return ephemeral(container);
}

function reviewSelectPanel(orders) {
  const container = new ContainerBuilder().setAccentColor(BRAND.amber);
  container.addTextDisplayComponents(
    text(`## ${EMOJI.xmas_star} Choose an order\nPick the completed order you want to review.`)
  );
  const menu = new StringSelectMenuBuilder()
    .setCustomId("sg:review:select")
    .setPlaceholder("Choose a completed order…")
    .setMinValues(1)
    .setMaxValues(1);
  for (const order of orders.slice(0, 25)) {
    menu.addOptions(
      new StringSelectMenuOptionBuilder()
        .setLabel(`#${pad(order.number)} · ${clean(order.serviceLabel, 70)}`.slice(0, 100))
        .setDescription(`Completed ${timestamp(order.updatedAt || order.createdAt)}`.slice(0, 100))
        .setValue(order.id)
        .setEmoji(EMOJI.orderstatus)
    );
  }
  container.addActionRowComponents(row(menu));
  container.addTextDisplayComponents(text(footer()));
  return ephemeral(container);
}

function taxPanel({ amount, pct, fee, net, grossUp, grossFee, grossNet }) {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addTextDisplayComponents(
    text(
      [
        `## ${EMOJI.info} Roblox Tax Calculator`,
        `**Input amount** · ${money(amount)} R$`,
        `**Tax (${pct}%)** · ${money(fee)} R$`,
        `**You receive** · ${money(net)} R$`,
      ].join("\n")
    )
  );
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text(
      [
        `To receive exactly **${money(amount)} R$**, the buyer must pay **${money(grossUp)} R$**.`,
        `-# That covers ${money(grossFee)} R$ tax and leaves ${money(grossNet)} R$.`,
      ].join("\n")
    )
  );
  container.addTextDisplayComponents(text(footer("Roblox marketplace fee")));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

/* ------------------------------------------------------------- order cards */

function orderButtons(order) {
  const id = order.id;
  const buttons = [];
  if (order.status === "pending") {
    buttons.push(button(`sg:order:claim:${id}`, "Claim Order", ButtonStyle.Success, { emoji: EMOJI.helper }));
    buttons.push(button(`sg:order:cancel:${id}`, "Cancel", ButtonStyle.Danger, { emoji: EMOJI.cross }));
  } else if (order.status === "claimed") {
    buttons.push(button(`sg:order:startwork:${id}`, "Start Work", ButtonStyle.Primary, { emoji: EMOJI.designer }));
    buttons.push(button(`sg:order:complete:${id}`, "Complete", ButtonStyle.Success, { emoji: EMOJI.check }));
    buttons.push(button(`sg:order:cancel:${id}`, "Cancel", ButtonStyle.Danger, { emoji: EMOJI.cross }));
  } else if (order.status === "in_progress") {
    buttons.push(button(`sg:order:complete:${id}`, "Complete", ButtonStyle.Success, { emoji: EMOJI.check }));
    buttons.push(button(`sg:order:cancel:${id}`, "Cancel", ButtonStyle.Danger, { emoji: EMOJI.cross }));
  } else if (order.status === "completed") {
    buttons.push(
      button(
        `sg:order:review:${id}`,
        order.reviewed ? "Reviewed" : "Leave Review",
        order.reviewed ? ButtonStyle.Secondary : ButtonStyle.Success,
        { emoji: EMOJI.xmas_star, disabled: Boolean(order.reviewed) }
      )
    );
    buttons.push(button(`sg:order:close:${id}`, "Close Ticket", ButtonStyle.Secondary, { emoji: EMOJI.muted }));
  } else if (order.status === "cancelled") {
    buttons.push(button(`sg:order:close:${id}`, "Close Ticket", ButtonStyle.Secondary, { emoji: EMOJI.muted }));
  }
  return buttons.length ? [row(...buttons)] : [];
}

function orderCard(order) {
  const meta = statusMeta(order.status);
  const container = new ContainerBuilder().setAccentColor(meta.color);
  const lines = [
    `# ${EMOJI.ticket} Order #${pad(order.number)}`,
    `**Status** · ${meta.emoji} ${meta.label}`,
    `**Service** · ${clean(order.serviceLabel, 100)}`,
    `**Customer** · <@${order.userId}>`,
    `**Roblox** · \`${clean(order.roblox, 60)}\``,
  ];
  if (order.designerId) lines.push(`**Designer** · <@${order.designerId}>`);
  container.addSectionComponents(section(lines.join("\n"), order.avatar || BRAND.logo));
  container.addSeparatorComponents(divider());
  const brief = [
    `### ${EMOJI.news} Brief`,
    clean(order.description, 1800),
    "",
    `**Budget** · ${clean(order.budget, 80)}`,
    `**Deadline** · ${clean(order.deadline, 80)}`,
  ];
  if (order.references) brief.push(`**References** · ${clean(order.references, 500)}`);
  container.addTextDisplayComponents(text(brief.join("\n")));
  if (order.status === "completed" && (order.finalPrice || order.note)) {
    container.addSeparatorComponents(divider());
    container.addTextDisplayComponents(
      text(
        [
          `### ${EMOJI.check} Delivery`,
          order.finalPrice ? `**Final price** · ${clean(order.finalPrice, 80)}` : "",
          order.note ? clean(order.note, 800) : "",
        ].filter(Boolean).join("\n")
      )
    );
  }
  if (order.status === "cancelled" && order.cancelReason) {
    container.addSeparatorComponents(divider());
    container.addTextDisplayComponents(
      text(`### ${EMOJI.cross} Cancelled\n${clean(order.cancelReason, 800)}`)
    );
  }
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text(`-# Opened ${timestamp(order.createdAt)} · ${BRAND.short}`)
  );
  const buttons = orderButtons(order);
  if (buttons.length) container.addActionRowComponents(...buttons);
  container.addMediaGalleryComponents(footerGallery());
  return payload(container, {
    allowedMentions: {
      parse: [],
      users: [order.userId, order.designerId].filter(Boolean),
    },
  });
}

function reviewCard(review) {
  const container = new ContainerBuilder().setAccentColor(BRAND.green);
  container.addSectionComponents(
    section(
      [
        `## ${stars(review.rating)} · ${review.rating}/5`,
        `“${clean(review.text, 1500)}”`,
        "",
        `**Product** · ${clean(review.product || review.serviceLabel, 100)}`,
        review.designerId ? `**Designer** · <@${review.designerId}>` : "",
        `**Customer** · <@${review.userId}>`,
      ].filter(Boolean).join("\n"),
      review.avatar || BRAND.logo
    )
  );
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text(`-# ${timestamp(review.createdAt)} · ${BRAND.short}`)
  );
  container.addMediaGalleryComponents(footerGallery());
  return payload(container, {
    allowedMentions: { parse: [], users: review.userId ? [review.userId] : [] },
  });
}

/* --------------------------------------------------------------- messages */

function successPanel(title, body, extraButtons = []) {
  const container = new ContainerBuilder().setAccentColor(BRAND.green);
  container.addTextDisplayComponents(text(`## ${EMOJI.check} ${title}\n${body}`));
  if (extraButtons.length) container.addActionRowComponents(row(...extraButtons));
  container.addTextDisplayComponents(text(footer()));
  return ephemeral(container);
}

function errorPanel(message) {
  const container = new ContainerBuilder().setAccentColor(BRAND.red);
  container.addTextDisplayComponents(text(`## ${EMOJI.warning} Something went wrong\n${clean(message, 1500)}`));
  container.addTextDisplayComponents(text(footer()));
  return ephemeral(container);
}

async function respondError(interaction, message) {
  const payload = errorPanel(message);
  if (interaction.deferred || interaction.replied) {
    return interaction.followUp(payload).catch(() => null);
  }
  return interaction.reply(payload).catch(() => null);
}

async function respondSuccess(interaction, title, body) {
  const payload = successPanel(title, body);
  if (interaction.deferred || interaction.replied) {
    return interaction.followUp(payload).catch(() => null);
  }
  return interaction.reply(payload).catch(() => null);
}

function verificationSuccess(verification) {
  const container = new ContainerBuilder().setAccentColor(BRAND.green);
  container.addSectionComponents(
    section(
      [
        `## ${EMOJI.verified} Verified`,
        `You are verified as **@${clean(verification.username, 60)}**.`,
        verification.displayName && verification.displayName !== verification.username
          ? `Display name · **${clean(verification.displayName, 60)}**`
          : "",
        "",
        "You now have the **Verified** role and can start an order.",
      ].filter(Boolean).join("\n"),
      verification.avatar || BRAND.logo
    )
  );
  container.addActionRowComponents(
    row(button("sg:order:start", "Start Order", ButtonStyle.Success, { emoji: EMOJI.ticket }))
  );
  container.addTextDisplayComponents(text(footer()));
  return ephemeral(container);
}

function verificationConfirm(verification) {
  const profile = `https://www.roblox.com/users/${verification.id}/profile`;
  const container = new ContainerBuilder().setAccentColor(BRAND.blue);
  container.addSectionComponents(
    section(
      [
        `## ${EMOJI.verified} Roblox account found`,
        `You have **[${clean(verification.username, 60)}](${profile})** linked.`,
        "",
        "Continue to verify this account, or change it on Dock Systems.",
      ].join("\n"),
      verification.avatar || BRAND.logo
    )
  );
  container.addActionRowComponents(
    row(
      linkButton("Change Account", "https://docksys.xyz/account", EMOJI.activity),
      button(`sg:verify:continue:${verification.id}`, "Continue", ButtonStyle.Success, { emoji: EMOJI.verified })
    )
  );
  container.addTextDisplayComponents(text(footer()));
  return ephemeral(container);
}

function orderCreated(order, channelId) {
  const container = new ContainerBuilder().setAccentColor(BRAND.green);
  container.addTextDisplayComponents(
    text(
      [
        `## ${EMOJI.check} Order #${pad(order.number)} created`,
        `Your **${clean(order.serviceLabel, 100)}** order is open in <#${channelId}>.`,
        "",
        "A designer will claim it soon. Keep an eye on the ticket for updates.",
      ].join("\n")
    )
  );
  container.addActionRowComponents(
    row(linkButton("Open Ticket", channelUrl(order.guildId, channelId), EMOJI.ticket))
  );
  container.addTextDisplayComponents(text(footer()));
  return ephemeral(container);
}

function reviewThanks(review, reviewsChannelId) {
  const container = new ContainerBuilder().setAccentColor(BRAND.green);
  container.addTextDisplayComponents(
    text(
      [
        `## ${EMOJI.xmas_star} Thanks for the review!`,
        `${stars(review.rating)} · **${review.rating}/5**`,
        "",
        reviewsChannelId
          ? `Your review is now live in <#${reviewsChannelId}>.`
          : "Your review has been saved.",
      ].join("\n")
    )
  );
  container.addTextDisplayComponents(text(footer()));
  return ephemeral(container);
}

function orderListPanel(orders) {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  if (!orders.length) {
    container.addTextDisplayComponents(
      text(`## ${EMOJI.orderstatus} Open Orders\nThere are no open orders right now.`)
    );
  } else {
    container.addTextDisplayComponents(
      text(
        [
          `## ${EMOJI.orderstatus} Open Orders · ${orders.length}`,
          ...orders.slice(0, 15).map(order => {
            const meta = statusMeta(order.status);
            return `${meta.emoji} **#${pad(order.number)}** · ${clean(order.serviceLabel, 60)} · <@${order.userId}> · <#${order.channelId}>`;
          }),
          orders.length > 15 ? `-# …and ${orders.length - 15} more` : "",
        ].filter(Boolean).join("\n")
      )
    );
  }
  container.addTextDisplayComponents(text(footer()));
  return ephemeral(container);
}

function setupSummary({ roles, channels, panels }) {
  const container = new ContainerBuilder().setAccentColor(BRAND.green);
  container.addTextDisplayComponents(
    text(
      [
        `## ${EMOJI.check} SG's Studios is set up`,
        `**Roles** · ${roles.join(", ") || "none"}`,
        `**Channels** · ${channels.length} ready`,
        `**Panels** · ${panels.join(", ") || "none"}`,
        "",
        "The dashboard, order panel, verification and review panels are live.",
      ].join("\n")
    )
  );
  container.addTextDisplayComponents(text(footer()));
  return ephemeral(container);
}

function helpPanel() {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addTextDisplayComponents(
    text(
      [
        `## ${EMOJI.bot} SG's Studios · Commands`,
        "**/dashboard** · post the dashboard panel",
        "**/order-panel** · post the order panel",
        "**/verify-panel** · post the verification panel",
        "**/review-panel** · post the review panel",
        "**/panels** · re-post every panel",
        "**/status** · set a service status (staff)",
        "**/orders** · list open orders (staff)",
        "**/tax** · Roblox tax calculator",
        "**/verify** · verify your Roblox username",
        "**/review** · review a completed order",
        "**/ping** · bot latency",
        "",
        "-# Everything is built with Discord Components V2.",
      ].join("\n")
    )
  );
  container.addTextDisplayComponents(text(footer()));
  return ephemeral(container);
}

module.exports = {
  V2_FLAGS,
  payload,
  ephemeral,
  asEphemeral,
  divider,
  text,
  row,
  button,
  linkButton,
  footer,
  footerGallery,
  clean,
  money,
  stars,
  pad,
  timestamp,
  channelUrl,
  statusMeta,
  dashboardPanel,
  orderPanel,
  statusBoard,
  verifyPanel,
  reviewPanel,
  pricesPanel,
  servicePickerPanel,
  reviewSelectPanel,
  taxPanel,
  orderCard,
  reviewCard,
  successPanel,
  errorPanel,
  respondError,
  respondSuccess,
  verificationSuccess,
  verificationConfirm,
  orderCreated,
  reviewThanks,
  orderListPanel,
  setupSummary,
  helpPanel,
};
