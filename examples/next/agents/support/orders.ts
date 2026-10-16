// Stand-in for your database: the lookup tool and @ mentions both read from it.
export const orders: Record<string, { status: string; item: string; eta?: string }> = {
  "A-1001": { status: "shipped", item: "Walnut desk lamp", eta: "Friday" },
  "A-1002": { status: "processing", item: "Linen throw" },
  "A-1003": { status: "delivered", item: "Ceramic mug set" },
};
