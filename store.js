"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DATA_FILE, SERVICES, REQUIRE_VERIFIED } = require("./config");

const DEFAULT_SERVICE_STATUS = Object.fromEntries(SERVICES.map(service => [service.key, "open"]));

function defaultData() {
  return {
    orders: [],
    reviews: [],
    verifications: {},
    credits: {},
    tickets: {},
    settings: {
      orderCounter: 0,
      serviceStatus: { ...DEFAULT_SERVICE_STATUS },
      requireVerified: REQUIRE_VERIFIED,
      layout: null,
      panels: {},
    },
  };
}

class Store {
  constructor(file = DATA_FILE) {
    this.file = file;
    this._queue = Promise.resolve();
    this._data = this._load();
  }

  _load() {
    try {
      const raw = fs.readFileSync(this.file, "utf8");
      const parsed = JSON.parse(raw);
      const base = defaultData();
      return {
        ...base,
        ...parsed,
        settings: {
          ...base.settings,
          ...(parsed.settings || {}),
          serviceStatus: {
            ...base.settings.serviceStatus,
            ...((parsed.settings && parsed.settings.serviceStatus) || {}),
          },
        },
      };
    } catch {
      return defaultData();
    }
  }

  get data() {
    return this._data;
  }

  save() {
    const dir = path.dirname(this.file);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this._data, null, 2));
    try {
      fs.renameSync(tmp, this.file);
    } catch {
      fs.copyFileSync(tmp, this.file);
      try { fs.rmSync(tmp, { force: true }); } catch { /* ignore */ }
    }
  }

  update(mutator) {
    const run = this._queue.then(async () => {
      const result = await mutator(this._data);
      this.save();
      return result;
    });
    this._queue = run.then(() => undefined, () => undefined);
    return run;
  }

  layout() {
    return this._data.settings.layout || null;
  }

  setLayout(layout) {
    this._data.settings.layout = layout;
    this.save();
    return layout;
  }

  setPanel(key, value) {
    this._data.settings.panels[key] = value;
    this.save();
    return value;
  }

  panel(key) {
    return this._data.settings.panels[key] || null;
  }

  nextOrderNumber() {
    this._data.settings.orderCounter = (this._data.settings.orderCounter || 0) + 1;
    return this._data.settings.orderCounter;
  }

  addOrder(order) {
    this._data.orders.push(order);
    this._data.tickets[order.channelId] = order.id;
    this.save();
    return order;
  }

  orderById(id) {
    return this._data.orders.find(order => order.id === id) || null;
  }

  orderByChannel(channelId) {
    const id = this._data.tickets[channelId];
    return id ? this.orderById(id) : null;
  }

  orderByNumber(number) {
    return this._data.orders.find(order => order.number === Number(number)) || null;
  }

  ordersForUser(userId) {
    return this._data.orders.filter(order => order.userId === userId);
  }

  openOrders() {
    return this._data.orders.filter(order => ["pending", "claimed", "in_progress"].includes(order.status));
  }

  completedUnreviewed(userId) {
    return this._data.orders.filter(order =>
      order.userId === userId && order.status === "completed" && !order.reviewed
    );
  }

  async updateOrder(id, patch) {
    return this.update(() => {
      const order = this.orderById(id);
      if (!order) return null;
      Object.assign(order, typeof patch === "function" ? patch(order) : patch);
      return order;
    });
  }

  addReview(review) {
    this._data.reviews.push(review);
    this.save();
    return review;
  }

  reviewsFor(orderId) {
    return this._data.reviews.filter(review => review.orderId === orderId);
  }

  verification(userId) {
    return this._data.verifications[userId] || null;
  }

  setVerification(userId, value) {
    this._data.verifications[userId] = value;
    this.save();
    return value;
  }

  serviceStatus() {
    return { ...DEFAULT_SERVICE_STATUS, ...(this._data.settings.serviceStatus || {}) };
  }

  setServiceStatus(serviceKey, status) {
    this._data.settings.serviceStatus[serviceKey] = status;
    this.save();
    return this.serviceStatus();
  }

  requireVerified() {
    return this._data.settings.requireVerified !== false;
  }

  credits(userId) {
    return Number(this._data.credits[userId] || 0);
  }

  addCredits(userId, amount) {
    const value = Math.max(0, Math.floor(Number(amount) || 0));
    this._data.credits[userId] = this.credits(userId) + value;
    this.save();
    return this._data.credits[userId];
  }

  removeCredits(userId, amount) {
    const value = Math.max(0, Math.floor(Number(amount) || 0));
    this._data.credits[userId] = Math.max(0, this.credits(userId) - value);
    this.save();
    return this._data.credits[userId];
  }

  newId() {
    return crypto.randomUUID();
  }
}

module.exports = { Store, defaultData };
