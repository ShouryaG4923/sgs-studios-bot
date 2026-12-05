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

const { BRAND, EMOJI, GUILD_ID, PRICE, SERVICES, SERVICE_STATUS } = require("./config");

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
        `# ${EMOJI.founder} Home`,
        `Welcome to **${BRAND.name}** — your go-to clothing design studio.`,
        "We create custom uniforms, shirts, hoodies and full group sets, designed one order at a time.",
        "",
        "Use the menu below for guidelines and purchase terms, or press **Services** to see what we offer.",
      ].join("\n"),
      BRAND.logo
    )
  );
  container.addSeparatorComponents(divider());

  const infoMenu = new StringSelectMenuBuilder()
    .setCustomId("sg:home:info")
    .setPlaceholder("Server Information")
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(
      new StringSelectMenuOptionBuilder()
        .setLabel("Guidelines")
        .setDescription("How we keep SG's Studios friendly")
        .setValue("guidelines")
        .setEmoji(EMOJI.news),
      new StringSelectMenuOptionBuilder()
        .setLabel("Purchase Terms")
        .setDescription("Payment, delivery and refunds")
        .setValue("terms")
        .setEmoji(EMOJI.ticket),
      new StringSelectMenuOptionBuilder()
        .setLabel("How to Order")
        .setDescription("Step-by-step ordering guide")
        .setValue("howto")
        .setEmoji(EMOJI.info),
      new StringSelectMenuOptionBuilder()
        .setLabel("Verification")
        .setDescription("Verify your Roblox account")
        .setValue("verify")
        .setEmoji(EMOJI.verified)
    );
  container.addActionRowComponents(row(infoMenu));

  const servicesChannel = layout?.channels?.services;
  container.addActionRowComponents(
    row(
      button("sg:help", "Help", ButtonStyle.Primary, { emoji: EMOJI.support }),
      servicesChannel
        ? linkButton("Services", channelUrl(GUILD_ID, servicesChannel), EMOJI.designer)
        : button("sg:services", "Services", ButtonStyle.Secondary, { emoji: EMOJI.designer })
    )
  );
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

function storePanel() {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addMediaGalleryComponents(bannerGallery());
  container.addTextDisplayComponents(
    text(
      [
        `## ${EMOJI.ticket} Store`,
        "Welcome to our Store. Every clothing package is **" + PRICE + "**.",
        "Browse the packages below and start an order in one click — a private ticket opens with a designer.",
      ].join("\n")
    )
  );
  container.addSeparatorComponents(divider());
  const menu = new StringSelectMenuBuilder()
    .setCustomId("sg:store:select")
    .setPlaceholder("Browse our clothing packages…")
    .setMinValues(1)
    .setMaxValues(1);
  for (const service of SERVICES) {
    menu.addOptions(
      new StringSelectMenuOptionBuilder()
        .setLabel(`${service.label} · ${service.price}`.slice(0, 100))
        .setDescription(service.description.slice(0, 100))
        .setValue(service.key)
        .setEmoji(service.emoji)
    );
  }
  container.addActionRowComponents(row(menu));
  container.addActionRowComponents(
    row(
      button("sg:order:start", "Order", ButtonStyle.Primary, { emoji: EMOJI.ticket }),
      button("sg:order:queue", "Queue", ButtonStyle.Secondary, { emoji: EMOJI.orderstatus }),
      button("sg:terms", "Purchase Terms", ButtonStyle.Secondary, { emoji: EMOJI.info })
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
        `## ${EMOJI.designer} Services`,
        "Welcome to our Services Hub. We're glad you decided to order with us.",
        "You can order using the button below. By placing an order you automatically agree to the purchase terms linked below.",
        "",
        `**Every clothing package · ${PRICE}**`,
      ].join("\n")
    )
  );
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text(
      [
        `### ${EMOJI.designer} What we design`,
        ...SERVICES.map(service => `${EMOJI.arrow} **${service.label}** · ${service.price}`),
      ].join("\n")
    )
  );
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text(`### ${EMOJI.orderstatus} Order status\n${statusLines(statusMap)}`)
  );
  container.addActionRowComponents(
    row(
      button("sg:order:start", "Order", ButtonStyle.Primary, { emoji: EMOJI.ticket }),
      button("sg:status", "Status", ButtonStyle.Secondary, { emoji: EMOJI.activity }),
      button("sg:terms", "Purchase Terms", ButtonStyle.Secondary, { emoji: EMOJI.info })
    )
  );
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

function supportersPanel(orders) {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addMediaGalleryComponents(bannerGallery());
  container.addTextDisplayComponents(
    text(
      [
        `## ${EMOJI.xmas_heart} Supporters`,
        "Thank you to every customer who has trusted SG's Studios with their clothing. Your support keeps the studio going.",
      ].join("\n")
    )
  );
  container.addSeparatorComponents(divider());
  const recent = (orders || [])
    .filter(order => order.status === "completed")
    .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt))
    .slice(0, 10);
  container.addTextDisplayComponents(
    text(
      recent.length
        ? [
            `### ${EMOJI.check} Recent supporters`,
            ...recent.map(
              order =>
                `${EMOJI.xmas_heart} <@${order.userId}> · **${clean(order.serviceLabel, 60)}** · ${timestamp(
                  order.updatedAt || order.createdAt
                )}`
            ),
          ].join("\n")
        : `### ${EMOJI.info} No completed orders yet\nBe the first to order and see your name here.`
    )
  );
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

function newsletterPanel() {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addMediaGalleryComponents(bannerGallery());
  container.addTextDisplayComponents(
    text(
      [
        `## ${EMOJI.news} Newsletter`,
        "Studio news, theme updates and open positions — all in one place.",
      ].join("\n")
    )
  );
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text(
      [
        `### ${EMOJI.xmas_snowflake} Holiday Theme`,
        "SG's Studios is dressed for the season. Expect festive colours, snow and a warm welcome all December.",
        "",
        `### ${EMOJI.staff} Staff Positions`,
        "We are looking for clothing designers to join the team. Open a ticket if you are interested — joining the team unlocks Robux bonuses for our highest-performing designers.",
        "",
        `### ${EMOJI.orderstatus} Order Status`,
        `All clothing packages are open · **${PRICE}**`,
      ].join("\n")
    )
  );
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

function guidelinesPanel() {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addMediaGalleryComponents(bannerGallery());
  container.addSectionComponents(
    section(
      [
        `## ${EMOJI.news} Guidelines`,
        "• Treat everyone with respect — no harassment, discrimination or drama.",
        "• Do not ping staff or designers — they are already notified when you open a ticket.",
        "• Remain patient and active in your ticket. No response for 24 hours may result in automatic closure.",
        "• Keep tickets on topic. One order per ticket.",
        "• Breaking these guidelines or the purchase terms may result in ticket closure with no refund.",
      ].join("\n"),
      BRAND.logo
    )
  );
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

function termsPanel() {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addMediaGalleryComponents(bannerGallery());
  container.addSectionComponents(
    section(
      [
        `## ${EMOJI.ticket} Purchase Terms`,
        `• Every clothing package costs **${PRICE}**. The tax is paid on top of the design price.`,
        "• Payment is taken before the finished design is delivered.",
        "• Designs are custom-made. Minor revisions are included; full redesigns may cost extra.",
        "• No refunds after work has started. If we cancel your order, you will be refunded in full.",
        "• Chargebacks result in a permanent ban and removal from the server.",
        "• Do not claim SG's Studios designs as your own or resell them.",
      ].join("\n"),
      BRAND.logo
    )
  );
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

function howToOrderPanel() {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addMediaGalleryComponents(bannerGallery());
  container.addSectionComponents(
    section(
      [
        `## ${EMOJI.info} How to Order`,
        `**01** Verify your Roblox username in the verification channel.`,
        `**02** Open the **Store** or press **Order** and pick a clothing package.`,
        `**03** Fill in your budget, priority, quantity and details.`,
        `**04** A private ticket opens — a designer claims it and keeps you updated.`,
        `**05** Pay **${PRICE}** when the design is ready.`,
        `**06** Receive your design and leave a review in the feedback channel.`,
      ].join("\n"),
      BRAND.logo
    )
  );
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

function queuePanel(orders) {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  const open = orders || [];
  container.addTextDisplayComponents(
    text(
      open.length
        ? [
            `## ${EMOJI.orderstatus} Order Queue · ${open.length}`,
            ...open.slice(0, 15).map(order => {
              const meta = statusMeta(order.status);
              return `${meta.emoji} **#${pad(order.number)}** · ${clean(
                order.serviceLabel,
                50
              )} · <@${order.userId}> · <#${order.channelId}>`;
            }),
          ].join("\n")
        : `## ${EMOJI.orderstatus} Order Queue\nThere are no open orders right now.`
    )
  );
  container.addTextDisplayComponents(text(footer()));
  return payload(container);
}

function userInfoPanel(order, member, stats) {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  const joined = member?.joinedTimestamp ? timestamp(member.joinedTimestamp) : "Unknown";
  container.addSectionComponents(
    section(
      [
        `## ${EMOJI.customer} User Information`,
        `**Customer** · <@${order.userId}>`,
        `**User ID** · \`${order.userId}\``,
        `**Roblox** · \`${clean(order.roblox, 60)}\``,
        `**Joined** · ${joined}`,
        "",
        `**Orders** · ${stats?.orders ?? 1}`,
        `**Completed** · ${stats?.completed ?? 0}`,
        `**Reviews** · ${stats?.reviews ?? 0}`,
      ].join("\n"),
      order.avatar || BRAND.logo
    )
  );
  container.addTextDisplayComponents(text(footer()));
  return payload(container);
}

function newsletterPost({ title, body, authorId }) {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addTextDisplayComponents(
    text(`## ${EMOJI.announcements} ${clean(title, 100)}\n${clean(body, 3000)}`)
  );
  container.addTextDisplayComponents(
    text(`-# Posted by <@${authorId}> · ${timestamp(Date.now())}`)
  );
  container.addMediaGalleryComponents(footerGallery());
  return payload(container, { allowedMentions: { parse: [] } });
}

function purchaseThanks(order) {
  const container = new ContainerBuilder().setAccentColor(BRAND.green);
  container.addTextDisplayComponents(
    text(
      [
        `## ${EMOJI.xmas_heart} Thanks For Purchasing — <@${order.userId}>`,
        `Thank you <@${order.userId}> for ordering **${clean(order.serviceLabel, 100)}**. We appreciate your purchase and hope you enjoy your design.`,
      ].join("\n")
    )
  );
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container, {
    allowedMentions: { parse: [], users: [order.userId] },
  });
}

function welcomeCard(member, layout) {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addMediaGalleryComponents(bannerGallery());
  container.addSectionComponents(
    section(
      [
        `# ${EMOJI.member} Welcome in — ${member}`,
        `Welcome to **${BRAND.name}**, your go-to clothing design studio.`,
        "Take a look at the home channel, read the guidelines and verify your Roblox username to unlock orders.",
        "We are excited to have you here.",
      ].join("\n"),
      member.displayAvatarURL({ size: 256 })
    )
  );
  const homeChannel = layout?.channels?.home;
  if (homeChannel) {
    container.addActionRowComponents(
      row(linkButton("Home", channelUrl(GUILD_ID, homeChannel), EMOJI.arrow))
    );
  }
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container, { allowedMentions: { users: [member.id] } });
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
  const staff = [];
  const manage = [];
  if (order.status === "pending") {
    staff.push(button(`sg:order:claim:${id}`, "Claim Order", ButtonStyle.Success, { emoji: EMOJI.helper }));
    staff.push(button(`sg:order:cancel:${id}`, "Cancel", ButtonStyle.Danger, { emoji: EMOJI.cross }));
  } else if (order.status === "claimed") {
    staff.push(button(`sg:order:startwork:${id}`, "Start Work", ButtonStyle.Primary, { emoji: EMOJI.designer }));
    staff.push(button(`sg:order:complete:${id}`, "Complete", ButtonStyle.Success, { emoji: EMOJI.check }));
    staff.push(button(`sg:order:cancel:${id}`, "Cancel", ButtonStyle.Danger, { emoji: EMOJI.cross }));
  } else if (order.status === "in_progress") {
    staff.push(button(`sg:order:complete:${id}`, "Complete", ButtonStyle.Success, { emoji: EMOJI.check }));
    staff.push(button(`sg:order:cancel:${id}`, "Cancel", ButtonStyle.Danger, { emoji: EMOJI.cross }));
  } else if (order.status === "completed") {
    manage.push(
      button(
        `sg:order:review:${id}`,
        order.reviewed ? "Reviewed" : "Leave Review",
        order.reviewed ? ButtonStyle.Secondary : ButtonStyle.Success,
        { emoji: EMOJI.xmas_star, disabled: Boolean(order.reviewed) }
      )
    );
  }
  if (!["completed", "cancelled", "closed"].includes(order.status)) {
    manage.push(button(`sg:order:edit:${id}`, "Edit Details", ButtonStyle.Secondary, { emoji: EMOJI.news }));
  }
  manage.push(button(`sg:order:info:${id}`, "User Information", ButtonStyle.Secondary, { emoji: EMOJI.customer }));
  if (order.status !== "closed") {
    manage.push(button(`sg:order:close:${id}`, "Close", ButtonStyle.Danger, { emoji: EMOJI.muted }));
  }
  const rows = [];
  if (staff.length) rows.push(row(...staff));
  if (manage.length) rows.push(row(...manage));
  return rows;
}

function orderCard(order) {
  const meta = statusMeta(order.status);
  const container = new ContainerBuilder().setAccentColor(meta.color);
  container.addMediaGalleryComponents(bannerGallery());
  container.addSectionComponents(
    section(
      [
        `# ${EMOJI.ticket} Order — <@${order.userId}>`,
        `**Order Opened By** · <@${order.userId}>`,
        "",
        "Hi, thanks for opening an order. We appreciate you taking the time to order with us. Our designers will be with you shortly. Please make sure your details are complete — you can update them with **Edit Details** below. Follow the ticket guidelines and purchase terms to avoid moderation or ticket closure.",
      ].join("\n"),
      order.avatar || BRAND.logo
    )
  );
  container.addSeparatorComponents(divider());
  container.addTextDisplayComponents(
    text(
      [
        `### ${EMOJI.news} Ticket Guidelines`,
        "• Do not ping anyone — staff are already notified.",
        "• Remain respectful and patient.",
        "• Remain active within your ticket — no response for 24 hours may result in automatic closure.",
        "• Breaking the purchase terms or ticket guidelines may result in closure with no refund.",
      ].join("\n")
    )
  );
  container.addSeparatorComponents(divider());
  const details = [
    `### ${EMOJI.orderstatus} Order Details`,
    `**Order** · #${pad(order.number)}`,
    `**Status** · ${meta.emoji} ${meta.label}`,
    `**Service** · ${clean(order.serviceLabel, 100)}`,
    `**Roblox** · \`${clean(order.roblox, 60)}\``,
    `**Budget** · ${clean(order.budget, 80)}`,
    `**Priority** · ${clean(order.priority || "No", 20)}`,
    `**Quantity** · ${clean(order.quantity || "1", 20)}`,
    `**Deadline** · ${clean(order.deadline || "Flexible", 80)}`,
  ];
  if (order.designerId) details.push(`**Designer** · <@${order.designerId}>`);
  details.push("", `**Details** · ${clean(order.description, 1200)}`);
  if (order.references) details.push(`**References** · ${clean(order.references, 400)}`);
  container.addTextDisplayComponents(text(details.join("\n")));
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
  const rows = orderButtons(order);
  if (rows.length) container.addActionRowComponents(...rows);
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
        "The home, store, services, verification, review and supporters panels are live.",
      ].join("\n")
    )
  );
  container.addTextDisplayComponents(text(footer()));
  return ephemeral(container);
}

function commandList() {
  return [
    `## ${EMOJI.bot} SG's Studios · Commands`,
    "**/dashboard** · post the home panel",
    "**/order-panel** · post the services panel",
    "**/verify-panel** · post the verification panel",
    "**/review-panel** · post the feedback panel",
    "**/panels** · re-post every panel",
    "**/setup** · create roles, channels and panels (admin)",
    "",
    "**/status** · set a service status (staff)",
    "**/orders** · list open orders (staff)",
    "**/newsletter** · post a newsletter update (staff)",
    "",
    "**/tax** · Roblox tax calculator",
    "**/verify** · verify your Roblox username",
    "**/review** · review a completed order",
    "**/credit** · check your studio credit",
    "**/embed** · build a custom Components V2 panel (staff)",
    "**/help** · show this command list",
    "**/ping** · bot latency",
    "",
    "-# Everything is built with Discord Components V2.",
  ];
}

function helpPanel() {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addTextDisplayComponents(text(commandList().join("\n")));
  container.addTextDisplayComponents(text(footer()));
  return ephemeral(container);
}

function commandsPanel() {
  const container = new ContainerBuilder().setAccentColor(BRAND.color);
  container.addMediaGalleryComponents(bannerGallery());
  container.addTextDisplayComponents(text(commandList().join("\n")));
  container.addTextDisplayComponents(text(footer()));
  container.addMediaGalleryComponents(footerGallery());
  return payload(container);
}

const homePanel = dashboardPanel;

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
  homePanel,
  storePanel,
  orderPanel,
  supportersPanel,
  newsletterPanel,
  guidelinesPanel,
  termsPanel,
  howToOrderPanel,
  queuePanel,
  userInfoPanel,
  newsletterPost,
  purchaseThanks,
  welcomeCard,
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
  commandsPanel,
};
