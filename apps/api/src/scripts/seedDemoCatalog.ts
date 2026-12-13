import { randomBytes } from 'crypto';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { loadMarketConfig } from '../config/marketConfig.js';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { User, hashPassword } from '../models/User.js';
import { WholesaleOffer } from '../models/WholesaleOffer.js';

/**
 * Demo catalogue seed for local UI previews.
 *
 * SAFETY: refuses to run unless the target database name contains "preview" or "demo",
 * so it can never write into a real working database by accident.
 *
 *   $env:MONGODB_URI = "mongodb://127.0.0.1:27017/dukaanlink_preview"
 *   npm -w @dukaanlink/api run seed:demo
 *
 * Account passwords are generated randomly and written to apps/api/.demo-credentials.local.json
 * (git-ignored). Re-running is idempotent for categories/products/offers and keeps existing accounts.
 */

const CATEGORIES = [
  { slug: 'rice-grains', en: 'Rice & Grains', ur: 'چاول اور اناج' },
  { slug: 'edible-oil', en: 'Edible Oil & Ghee', ur: 'خوردنی تیل اور گھی' },
  { slug: 'flour-sugar', en: 'Flour & Sugar', ur: 'آٹا اور چینی' },
  { slug: 'tea-beverages', en: 'Tea & Beverages', ur: 'چائے اور مشروبات' },
  { slug: 'spices-pulses', en: 'Spices & Pulses', ur: 'مصالحے اور دالیں' },
  { slug: 'packaged-goods', en: 'Packaged Goods', ur: 'پیک شدہ اشیاء' },
];

type Seed = {
  sku: string;
  cat: string;
  brand: string;
  en: string;
  ur: string;
  desc: string;
  variant: string;
  pack: string;
  unitType: 'bag' | 'carton' | 'tin' | 'pack' | 'crate' | 'bottle' | 'box';
  unitEn: string;
  unitUr: string;
  image?: string;
  offers: Array<{ w: number; price: number; moq: number; stock: number }>;
};

const PRODUCTS: Seed[] = [
  { sku: 'RICE-SELLA-25', cat: 'rice-grains', brand: 'Guard', en: 'Super Kernel Sella Basmati Rice', ur: 'سپر کرنل سیلا باسمتی چاول', desc: 'Long-grain parboiled basmati, aged twelve months.', variant: 'Sella', pack: '25 kg', unitType: 'bag', unitEn: 'Bag', unitUr: 'بوری', image: '/images/pack-rice.jpg', offers: [{ w: 0, price: 11850, moq: 5, stock: 140 }, { w: 1, price: 12100, moq: 3, stock: 60 }, { w: 2, price: 12400, moq: 2, stock: 8 }] },
  { sku: 'RICE-IRRI6-40', cat: 'rice-grains', brand: 'Falak', en: 'IRRI-6 Long Grain Rice', ur: 'اری-6 لمبا چاول', desc: 'Everyday long-grain rice for retail repacking.', variant: 'Standard', pack: '40 kg', unitType: 'bag', unitEn: 'Bag', unitUr: 'بوری', offers: [{ w: 1, price: 9600, moq: 4, stock: 90 }] },
  { sku: 'OIL-CANOLA-5L-4', cat: 'edible-oil', brand: 'Dalda', en: 'Canola Cooking Oil 5L', ur: 'کینولا کوکنگ آئل 5 لیٹر', desc: 'Cholesterol-free canola oil in sealed bottles.', variant: 'Canola', pack: '4 × 5 L', unitType: 'carton', unitEn: 'Carton', unitUr: 'کارٹن', image: '/images/pack-oil.jpg', offers: [{ w: 0, price: 10980, moq: 2, stock: 75 }, { w: 2, price: 11240, moq: 1, stock: 40 }] },
  { sku: 'GHEE-BANASPATI-16', cat: 'edible-oil', brand: 'Habib', en: 'Banaspati Ghee Tin', ur: 'بناسپتی گھی ٹن', desc: 'Vitamin-fortified banaspati in a resealable tin.', variant: 'Standard', pack: '16 kg', unitType: 'tin', unitEn: 'Tin', unitUr: 'ٹن', offers: [{ w: 2, price: 8650, moq: 2, stock: 6 }] },
  { sku: 'FLOUR-CHAKKI-20', cat: 'flour-sugar', brand: 'Sunridge', en: 'Chakki Atta Whole Wheat Flour', ur: 'چکی آٹا', desc: 'Stone-ground whole wheat flour.', variant: 'Chakki', pack: '20 kg', unitType: 'bag', unitEn: 'Bag', unitUr: 'بوری', image: '/images/pack-flour.jpg', offers: [{ w: 0, price: 2890, moq: 10, stock: 400 }, { w: 1, price: 2840, moq: 20, stock: 260 }] },
  { sku: 'SUGAR-REFINED-50', cat: 'flour-sugar', brand: 'Al-Moiz', en: 'Refined White Sugar', ur: 'سفید ریفائنڈ چینی', desc: 'Fine-grain refined sugar.', variant: 'Fine', pack: '50 kg', unitType: 'bag', unitEn: 'Bag', unitUr: 'بوری', offers: [{ w: 0, price: 7450, moq: 3, stock: 120 }, { w: 1, price: 7390, moq: 5, stock: 80 }, { w: 2, price: 7600, moq: 1, stock: 30 }] },
  { sku: 'TEA-DANEDAR-950', cat: 'tea-beverages', brand: 'Tapal', en: 'Danedar Black Tea', ur: 'دانے دار کالی چائے', desc: 'Strong granular black tea blend.', variant: 'Danedar', pack: '12 × 950 g', unitType: 'carton', unitEn: 'Carton', unitUr: 'کارٹن', image: '/images/pack-tea.jpg', offers: [{ w: 1, price: 18200, moq: 1, stock: 45 }, { w: 2, price: 18650, moq: 1, stock: 20 }] },
  { sku: 'TEA-GREEN-30', cat: 'tea-beverages', brand: 'Lipton', en: 'Green Tea Envelopes', ur: 'گرین ٹی ساشے', desc: 'Individually sealed green tea bags.', variant: 'Jasmine', pack: '24 × 30 bags', unitType: 'carton', unitEn: 'Carton', unitUr: 'کارٹن', offers: [{ w: 0, price: 9800, moq: 1, stock: 0 }] },
  { sku: 'SPICE-MIX-50', cat: 'spices-pulses', brand: 'Shan', en: 'Biryani Masala Spice Mix', ur: 'بریانی مصالحہ', desc: 'Recipe spice mix in retail sachets.', variant: 'Biryani', pack: '144 × 50 g', unitType: 'carton', unitEn: 'Carton', unitUr: 'کارٹن', image: '/images/pack-spices.jpg', offers: [{ w: 0, price: 15600, moq: 1, stock: 30 }, { w: 1, price: 15200, moq: 2, stock: 24 }] },
  { sku: 'DAAL-MASOOR-40', cat: 'spices-pulses', brand: 'Mehran', en: 'Masoor Daal Red Lentils', ur: 'مسور کی دال', desc: 'Cleaned and sorted red lentils.', variant: 'Washed', pack: '40 kg', unitType: 'bag', unitEn: 'Bag', unitUr: 'بوری', offers: [{ w: 2, price: 13900, moq: 2, stock: 50 }] },
  { sku: 'PKG-NOODLE-CTN', cat: 'packaged-goods', brand: 'Knorr', en: 'Chicken Instant Noodles', ur: 'چکن انسٹنٹ نوڈلز', desc: 'Single-serve instant noodles.', variant: 'Chicken', pack: '72 × 66 g', unitType: 'carton', unitEn: 'Carton', unitUr: 'کارٹن', image: '/images/pack-carton.jpg', offers: [{ w: 0, price: 4320, moq: 5, stock: 210 }, { w: 1, price: 4290, moq: 10, stock: 150 }, { w: 2, price: 4400, moq: 2, stock: 60 }] },
  { sku: 'PKG-BISCUIT-CTN', cat: 'packaged-goods', brand: 'Peek Freans', en: 'Sooper Egg & Butter Biscuits', ur: 'سوپر بسکٹ', desc: 'Ticky-pack biscuits for counter display.', variant: 'Ticky Pack', pack: '24 × 12 packs', unitType: 'carton', unitEn: 'Carton', unitUr: 'کارٹن', offers: [{ w: 1, price: 5760, moq: 3, stock: 95 }] },
];

const WHOLESALERS = [
  { name: 'Punjab Staples Distribution House', contact: 'Imran Qureshi', city: 'Lahore', zone: 'ZONE_CENTRAL', reg: 'NTN-4471209' },
  { name: 'Ravi Grain Traders', contact: 'Sadia Memon', city: 'Lahore', zone: 'ZONE_NORTH', reg: 'NTN-3380154' },
  { name: 'Al-Noor Wholesale Co.', contact: 'Bilal Ahmed', city: 'Lahore', zone: 'ZONE_SOUTH', reg: 'NTN-5502317' },
];

const run = async () => {
  const dbName = new URL(env.mongodbUri.replace('mongodb+srv://', 'https://').replace('mongodb://', 'http://')).pathname.replace('/', '');
  if (!/preview|demo/i.test(dbName)) {
    console.error(`[seed:demo] Refusing to seed database "${dbName}". Point MONGODB_URI at a *_preview or *_demo database.`);
    process.exit(1);
  }

  const market = loadMarketConfig();
  const connected = await connectDatabase();
  if (!connected) {
    console.error('[seed:demo] Could not connect to MongoDB.');
    process.exit(1);
  }

  const credentialsPath = path.resolve(process.cwd(), '.demo-credentials.local.json');
  const credentials: Record<string, { email: string; password: string }> = fs.existsSync(credentialsPath)
    ? JSON.parse(fs.readFileSync(credentialsPath, 'utf8'))
    : {};

  const ensureUser = async (
    key: string,
    data: {
      email: string;
      fullName: string;
      role: 'retailer' | 'wholesaler' | 'super_admin';
      businessName: string;
      city: string;
      zone: string;
      reg?: string;
    }
  ) => {
    const existing = await User.findOne({ email: data.email });
    if (existing) return existing;
    const password = `Dl${randomBytes(9).toString('base64url')}9a`;
    credentials[key] = { email: data.email, password };
    return User.create({
      marketCode: market.marketCode,
      fullName: data.fullName,
      email: data.email,
      passwordHash: await hashPassword(password),
      role: data.role,
      isActive: true,
      contactVerification: { emailVerified: true, phoneVerified: true },
      businessProfile: {
        businessName: data.businessName,
        city: data.city,
        zoneCode: data.zone,
        address: '14 Wholesale Market Road, Block C',
        phone: '+92-300-1234567',
        registrationNumber: data.reg,
        verificationStatus: 'verified',
        verifiedAt: new Date('2025-03-01'),
        isComplete: true,
      },
    });
  };

  await ensureUser('super_admin', {
    email: 'admin@preview.dukaanlink.test',
    fullName: 'Preview Administrator',
    role: 'super_admin',
    businessName: 'DukaanLink Operations',
    city: 'Lahore',
    zone: 'ZONE_CENTRAL',
  });
  await ensureUser('retailer', {
    email: 'retailer@preview.dukaanlink.test',
    fullName: 'Ayesha Khan',
    role: 'retailer',
    businessName: 'Al-Madina Kiryana Store',
    city: 'Lahore',
    zone: 'ZONE_CENTRAL',
  });
  const wholesalers = [];
  for (const [i, w] of WHOLESALERS.entries()) {
    wholesalers.push(
      await ensureUser(`wholesaler_${i + 1}`, {
        email: `wholesaler${i + 1}@preview.dukaanlink.test`,
        fullName: w.contact,
        role: 'wholesaler',
        businessName: w.name,
        city: w.city,
        zone: w.zone,
        reg: w.reg,
      })
    );
  }

  const categoryIds = new Map<string, mongoose.Types.ObjectId>();
  for (const [i, c] of CATEGORIES.entries()) {
    const doc = await Category.findOneAndUpdate(
      { marketCode: market.marketCode, slug: c.slug },
      { $setOnInsert: { marketCode: market.marketCode, slug: c.slug, name: { en: c.en, ur: c.ur }, sortOrder: i, isActive: true } },
      { upsert: true, new: true }
    );
    categoryIds.set(c.slug, doc._id as mongoose.Types.ObjectId);
  }

  for (const p of PRODUCTS) {
    const product = await Product.findOneAndUpdate(
      { marketCode: market.marketCode, canonicalSku: p.sku },
      {
        $setOnInsert: {
          marketCode: market.marketCode,
          canonicalSku: p.sku,
          categoryId: categoryIds.get(p.cat),
          brand: p.brand,
          name: { en: p.en, ur: p.ur },
          description: { en: p.desc, ur: '' },
          variantLabel: p.variant,
          packSize: p.pack,
          unitType: p.unitType,
          unitLabel: { en: p.unitEn, ur: p.unitUr },
          imageUrl: p.image,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );
    for (const o of p.offers) {
      const w = wholesalers[o.w];
      await WholesaleOffer.findOneAndUpdate(
        { wholesalerId: w._id, productId: product._id },
        {
          $setOnInsert: {
            marketCode: market.marketCode,
            productId: product._id,
            wholesalerId: w._id,
            wholesalerSku: `${p.sku}-W${o.w + 1}`,
            wholesalePrice: o.price,
            moq: o.moq,
            stockQty: o.stock,
            reservedQty: 0,
            moderationStatus: 'approved',
            isActive: true,
          },
        },
        { upsert: true }
      );
    }
  }

  fs.writeFileSync(credentialsPath, JSON.stringify(credentials, null, 2));
  console.log(`[seed:demo] Seeded ${CATEGORIES.length} categories and ${PRODUCTS.length} products into "${dbName}".`);
  console.log(`[seed:demo] Account credentials: ${credentialsPath}`);
  await mongoose.disconnect();
};

run().catch(async (err) => {
  console.error('[seed:demo] Failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
