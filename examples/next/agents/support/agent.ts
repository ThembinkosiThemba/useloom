import { anthropic } from "@ai-sdk/anthropic";
import { defineAgent } from "useloom";
import { sqliteStore } from "useloom/sqlite";
import { orders } from "./orders";

export default defineAgent({
  model: anthropic("claude-sonnet-5-5"),
  store: sqliteStore(),
  // The user approves each refund before it runs.
  approval: { refund: true },

  // "@" suggests orders; the model gets each mentioned order's details.
  mentions: {
    search: (query) =>
      Object.entries(orders)
        .filter(([id, o]) => `${id} ${o.item}`.toLowerCase().includes(query.toLowerCase()))
        .map(([id, o]) => ({ id, label: id, description: o.item, type: "order" })),
    resolve: (mention) => {
      const order = orders[mention.id];
      return order && `Order ${mention.id}: ${order.item}, ${order.status}${order.eta ? `, arriving ${order.eta}` : ""}.`;
    },
  },

  // "/" commands: each one becomes the prompt the model gets.
  commands: {
    summarize: {
      description: "Summarize this conversation",
      prompt: "Summarize our conversation so far in three short bullets.",
    },
    refund: {
      description: "Start a refund for an order",
      prompt: (args) =>
        args
          ? `The customer wants a refund for order ${args}. Look the order up and, if it qualifies, issue the refund.`
          : "The customer wants a refund. Ask which order.",
    },
  },
});
