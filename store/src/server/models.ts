import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

function model<S extends Schema>(name: string, schema: S) {
  if (process.env.NODE_ENV === "development" && mongoose.models[name]) mongoose.deleteModel(name);
  return (mongoose.models[name] as Model<InferSchemaType<S>>) || mongoose.model<InferSchemaType<S>>(name, schema as never);
}
const opts = { timestamps: true, minimize: false } as const;

const productSchema = new Schema({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  category: { type: String, required: true, index: true },
  description: { type: String, default: "" },
  price: { type: Number, required: true },
  compareAt: { type: Number, default: null },
  demoPrice: { type: Boolean, default: false },
  images: [{ _id: false, url: String, alt: String, role: String }],
  sizes: [{ _id: false, key: String, group: String, label: String, stock: Number }],
  collections: [String],
  status: { type: String, default: "draft", index: true },
  releaseAt: { type: Date, default: null },
  sort: { type: Number, default: 0 },
}, opts);

const siteSchema = new Schema({
  key: { type: String, required: true, unique: true },
  revision: { type: Number, default: 1 },
  data: { type: Schema.Types.Mixed, required: true },
  updatedBy: String,
}, opts);

const versionSchema = new Schema({
  data: { type: Schema.Types.Mixed, required: true },
  label: String,
  by: String,
}, opts);

const orderSchema = new Schema({
  number: { type: String, required: true, unique: true },
  token: { type: String, required: true },
  userId: { type: String, default: null, index: true },
  email: { type: String, required: true, index: true },
  name: String,
  address: { type: Schema.Types.Mixed },
  items: [{ _id: false, productId: String, name: String, slug: String, image: String, sizeKey: String, sizeLabel: String, qty: Number, unitPrice: Number }],
  subtotal: Number, discount: Number, shipping: Number, tax: Number, total: Number,
  currency: String,
  discountCode: { type: String, default: null },
  status: { type: String, default: "pending", index: true },
  needsAttention: { type: String, default: "" },
  paidAt: { type: Date, default: null },
  provider: String,
  providerRef: { type: String, index: true },
  paymentId: String,
  testMode: Boolean,
  tracking: { type: String, default: "" },
  /** "productId:sizeKey" for items that had already sold out, so a refund does not put them back into stock. */
  unfilled: [String],
  refundStartedAt: { type: Date, default: null },
  notes: { type: String, default: "" },
}, opts);

const cartSchema = new Schema({
  userId: { type: String, required: true, unique: true },
  items: [{ _id: false, productId: String, sizeKey: String, qty: Number }],
}, opts);

const discountSchema = new Schema({
  code: { type: String, required: true, unique: true },
  type: { type: String, required: true },
  value: { type: Number, required: true },
  minSubtotal: { type: Number, default: 0 },
  usageLimit: { type: Number, default: null },
  used: { type: Number, default: 0 },
  expiresAt: { type: Date, default: null },
  active: { type: Boolean, default: true },
}, opts);

const storeSettingsSchema = new Schema({
  key: { type: String, required: true, unique: true },
  shippingRates: [{ _id: false, name: String, countries: [String], amount: Number, freeOver: { type: Number, default: null } }],
  taxPercent: { type: Number, default: 0 },
  lowStock: { type: Number, default: 3 },
  contactEmail: { type: String, default: "" },
  businessCountry: { type: String, default: "" },
  social: { type: Schema.Types.Mixed, default: {} },
}, opts);

const subscriberSchema = new Schema({ email: { type: String, required: true, unique: true }, source: String }, opts);
const emailSchema = new Schema({ to: String, subject: String, text: String, sent: Boolean }, opts);
const mediaSchema = new Schema({ url: { type: String, required: true }, name: String }, opts);
const webhookSchema = new Schema({ eventId: { type: String, required: true, unique: true } }, opts);

export const Product = model("Product", productSchema);
export const Site = model("Site", siteSchema);
export const Version = model("Version", versionSchema);
export const Order = model("Order", orderSchema);
export const Cart = model("Cart", cartSchema);
export const Discount = model("Discount", discountSchema);
export const StoreSettings = model("StoreSettings", storeSettingsSchema);
export const Subscriber = model("Subscriber", subscriberSchema);
export const Email = model("Email", emailSchema);
export const Media = model("Media", mediaSchema);
export const WebhookEvent = model("WebhookEvent", webhookSchema);
