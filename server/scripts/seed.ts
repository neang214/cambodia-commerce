/**
 * Development data. Safe to run more than once.
 * The exchange rate, zone codes, shops and prices are placeholders, not real data.
 */
import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { PrismaClient, type Currency, type StockStatus, type VerificationTier, type ZoneType } from '@prisma/client';

const prisma = new PrismaClient();
const source = process.env.FX_SOURCE || 'NBC';

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Do not seed demo data in production');

  const { ADMIN_PHONE, ADMIN_PASSWORD } = process.env;
  if (ADMIN_PHONE && ADMIN_PASSWORD) {
    if (!/^\+[1-9]\d{6,14}$/.test(ADMIN_PHONE)) throw new Error('ADMIN_PHONE must look like +85512345678');
    if (ADMIN_PASSWORD.length < 8) throw new Error('ADMIN_PASSWORD needs 8 characters or more');
    const existingAdmin = await prisma.user.findUnique({ where: { phone: ADMIN_PHONE } });
    if (!existingAdmin) {
      await prisma.user.create({
        data: {
          phone: ADMIN_PHONE,
          displayName: 'Admin',
          role: 'ADMIN',
          phoneVerifiedAt: new Date(),
          passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12),
        },
      });
    } else if (existingAdmin.role !== 'ADMIN') {
      throw new Error(`Refusing to promote existing non-admin account ${ADMIN_PHONE} to ADMIN`);
    }
  }

  // 1. Exchange rate
  const rate =
    (await prisma.exchangeRate.findFirst({ where: { source }, orderBy: { effectiveFrom: 'desc' } })) ??
    (await prisma.exchangeRate.create({ data: { source, khrPerUsd: 4050, effectiveFrom: new Date() } }));
  const fx = Number(rate.khrPerUsd);

  // 2. Zones (Phnom Penh + khans, Siem Reap, Sihanoukville)
  const upsertZone = (
    code: string,
    nameEn: string,
    nameKm: string,
    type: ZoneType,
    parentId: string | null,
    centerLat: number,
    centerLng: number,
  ) => {
    const data = {
      nameEn,
      nameKm,
      type,
      parentId,
      level: parentId ? ('DISTRICT' as const) : ('PROVINCE' as const),
      slug: `${nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${code.toLowerCase()}`,
      centerLat,
      centerLng,
    };
    return prisma.zone.upsert({ where: { code }, create: { code, ...data }, update: data });
  };

  const phnomPenh = await upsertZone('DEMO-12', 'Phnom Penh', 'ភ្នំពេញ', 'CAPITAL', null, 11.5564, 104.9282);
  const chamkarMon = await upsertZone('DEMO-1201', 'Chamkar Mon', 'ចំការមន', 'KHAN', phnomPenh.id, 11.5449, 104.9203);
  const daunPenh = await upsertZone('DEMO-1202', 'Daun Penh', 'ដូនពេញ', 'KHAN', phnomPenh.id, 11.5725, 104.9232);
  const tuolKouk = await upsertZone('DEMO-1204', 'Tuol Kouk', 'ទួលគោក', 'KHAN', phnomPenh.id, 11.5761, 104.8992);
  const senSok = await upsertZone('DEMO-1208', 'Sen Sok', 'សែនសុខ', 'KHAN', phnomPenh.id, 11.5944, 104.8837);
  const bkk = await upsertZone('DEMO-1213', 'Boeng Keng Kang', 'បឹងកេងកង', 'KHAN', phnomPenh.id, 11.5513, 104.9228);

  const siemReap = await upsertZone('DEMO-17', 'Siem Reap', 'សៀមរាប', 'PROVINCE', null, 13.3633, 103.8564);
  const krongSiemReap = await upsertZone('DEMO-1710', 'Krong Siem Reap', 'ក្រុងសៀមរាប', 'KRONG', siemReap.id, 13.3633, 103.8564);

  const sihanouk = await upsertZone('DEMO-18', 'Preah Sihanouk', 'ព្រះសីហនុ', 'PROVINCE', null, 10.6275, 103.5221);
  await upsertZone('DEMO-1801', 'Krong Preah Sihanouk', 'ក្រុងព្រះសីហនុ', 'KRONG', sihanouk.id, 10.6275, 103.5221);

  // 3. Categories + subcategories
  const catIds: Record<string, string> = {};
  const upsertCategory = async (
    slug: string,
    nameEn: string,
    nameKm: string,
    requiresAuthenticityCheck: boolean,
    sortOrder: number,
    parentSlug?: string,
  ) => {
    const parentId = parentSlug ? catIds[parentSlug]! : null;
    const path = parentSlug ? `${parentSlug}/${slug}` : slug;
    const depth = parentSlug ? 1 : 0;
    const row = await prisma.category.upsert({
      where: { slug },
      create: { slug, path, depth, parentId, nameEn, nameKm, requiresAuthenticityCheck, sortOrder },
      update: { nameEn, nameKm, sortOrder },
    });
    catIds[slug] = row.id;
  };

  await upsertCategory('skincare', 'Skincare', 'ថែរក្សាស្បែក', true, 0);
  await upsertCategory('sunscreen', 'Sunscreen', 'ឡេការពារកម្តៅថ្ងៃ', true, 0, 'skincare');
  await upsertCategory('cleanser', 'Cleansers', 'ហ្វូមលាងមុខ', true, 1, 'skincare');

  await upsertCategory('groceries', 'Groceries', 'គ្រឿងទេស', false, 1);
  await upsertCategory('rice-grains', 'Rice & Grains', 'អង្ករ និងធញ្ញជាតិ', false, 0, 'groceries');
  await upsertCategory('snacks', 'Snacks & Noodles', 'អាហារសម្រន់', false, 1, 'groceries');

  await upsertCategory('beverages', 'Beverages', 'ភេសជ្ជៈ', false, 2);
  await upsertCategory('water', 'Water', 'ទឹកបរិសុទ្ធ', false, 0, 'beverages');
  await upsertCategory('coffee-tea', 'Coffee & Tea', 'កាហ្វេ និងតែ', false, 1, 'beverages');

  await upsertCategory('household', 'Household', 'គ្រឿងប្រើប្រាស់ក្នុងផ្ទះ', false, 3);
  await upsertCategory('electronics', 'Electronics', 'គ្រឿងអេឡិចត្រូនិក', true, 4);
  await upsertCategory('accessories', 'Chargers & Audio', 'ឧបករណ៍សាក និងកាស', true, 0, 'electronics');

  // 4. Brands
  const brandIds: Record<string, string> = {};
  const brands = [
    ['la-roche-posay', 'La Roche-Posay', 'FR'],
    ['cerave', 'CeraVe', 'US'],
    ['biore', 'Biore', 'JP'],
    ['kulen', 'Kulen', 'KH'],
    ['vital', 'Vital', 'KH'],
    ['angkor-milk', 'Angkor Milk', 'KH'],
    ['brown', 'Brown Roastery', 'KH'],
    ['mama', 'MAMA', 'TH'],
    ['omo', 'OMO', 'NL'],
    ['anker', 'Anker', 'CN'],
    ['xiaomi', 'Xiaomi', 'CN'],
  ] as const;

  for (const [slug, name, originCountry] of brands) {
    const b = await prisma.brand.upsert({
      where: { slug },
      create: { slug, name, originCountry, isVerified: true },
      update: { name, originCountry },
    });
    brandIds[slug] = b.id;
  }

  // 5. Demo users (set DEMO_PASSWORD in .env, or a fresh random dev password is generated)
  const demoPasswordPlain = process.env.DEMO_PASSWORD || randomBytes(9).toString('base64url');
  const demoPass = await bcrypt.hash(demoPasswordPlain, 10);
  const upsertUser = (phone: string, displayName: string, role: 'BUYER' | 'MERCHANT') =>
    prisma.user.upsert({
      where: { phone },
      create: { phone, displayName, role, phoneVerifiedAt: new Date(), passwordHash: demoPass },
      update: { displayName, passwordHash: demoPass },
    });

  const owner1 = await upsertUser('+85512000001', 'Sokha (Demo Mart)', 'MERCHANT');
  const owner2 = await upsertUser('+85512000002', 'Dara (Lotus Beauty)', 'MERCHANT');
  const owner3 = await upsertUser('+85512000003', 'Vanna (PP Tech Hub)', 'MERCHANT');
  const buyer1 = await upsertUser('+85512000004', 'Sreyneang (Buyer)', 'BUYER');
  const buyer2 = await upsertUser('+85512000005', 'Rith (Buyer)', 'BUYER');

  // 6. Merchants & Branches
  const merchantConfigs = [
    {
      slug: 'demo-mart',
      businessName: 'Demo Mart',
      businessNameKm: 'ដេម៉ូម៉ាត',
      ownerId: owner1.id,
      verificationTier: 'DOCUMENT_VERIFIED' as VerificationTier,
      branches: [
        {
          slug: 'demo-mart-center',
          name: 'Demo Mart — Chamkar Mon',
          nameKm: 'ដេម៉ូម៉ាត ចំការមន',
          provinceId: phnomPenh.id,
          districtId: chamkarMon.id,
          addressLine: 'St. 310, Chamkar Mon, Phnom Penh',
          phone: '+85512000011',
          telegramHandle: 'demomart_cm',
          latitude: 11.5449,
          longitude: 104.9203,
          verificationTier: 'SITE_VERIFIED' as VerificationTier,
          deliveryEnabled: true,
          deliveryFeeUsd: 1.5,
        },
        {
          slug: 'demo-mart-tuol-kouk',
          name: 'Demo Mart — Tuol Kouk',
          nameKm: 'ដេម៉ូម៉ាត ទួលគោក',
          provinceId: phnomPenh.id,
          districtId: tuolKouk.id,
          addressLine: 'St. 289, Tuol Kouk, Phnom Penh',
          phone: '+85512000012',
          telegramHandle: 'demomart_tk',
          latitude: 11.5761,
          longitude: 104.8992,
          verificationTier: 'DOCUMENT_VERIFIED' as VerificationTier,
          deliveryEnabled: true,
          deliveryFeeUsd: 1.5,
        },
      ],
    },
    {
      slug: 'lotus-beauty',
      businessName: 'Lotus Beauty Care',
      businessNameKm: 'ឡូទុស ប៊ីយូធី',
      ownerId: owner2.id,
      verificationTier: 'SITE_VERIFIED' as VerificationTier,
      branches: [
        {
          slug: 'lotus-beauty-bkk1',
          name: 'Lotus Beauty — BKK1',
          nameKm: 'ឡូទុស ប៊ីយូធី បឹងកេងកង១',
          provinceId: phnomPenh.id,
          districtId: bkk.id,
          addressLine: 'St. 278, Boeng Keng Kang 1, Phnom Penh',
          phone: '+85512000021',
          telegramHandle: 'lotusbeauty_bkk1',
          latitude: 11.5513,
          longitude: 104.9228,
          verificationTier: 'SITE_VERIFIED' as VerificationTier,
          deliveryEnabled: true,
          deliveryFeeUsd: 1.0,
        },
        {
          slug: 'riverside-beauty-daun-penh',
          name: 'Lotus Beauty — Riverside',
          nameKm: 'ឡូទុស ប៊ីយូធី ដូនពេញ',
          provinceId: phnomPenh.id,
          districtId: daunPenh.id,
          addressLine: 'Preah Sisowath Quay, Daun Penh, Phnom Penh',
          phone: '+85512000022',
          telegramHandle: 'lotusbeauty_dp',
          latitude: 11.5725,
          longitude: 104.9232,
          verificationTier: 'DOCUMENT_VERIFIED' as VerificationTier,
          deliveryEnabled: true,
          deliveryFeeUsd: 1.5,
        },
      ],
    },
    {
      slug: 'pp-tech-hub',
      businessName: 'Phnom Penh Tech Hub',
      businessNameKm: 'ភ្នំពេញ តិចហាប់',
      ownerId: owner3.id,
      verificationTier: 'SITE_VERIFIED' as VerificationTier,
      branches: [
        {
          slug: 'pp-tech-hub-sen-sok',
          name: 'PP Tech Hub — Sen Sok',
          nameKm: 'ភ្នំពេញ តិចហាប់ សែនសុខ',
          provinceId: phnomPenh.id,
          districtId: senSok.id,
          addressLine: 'St. 1986, Sen Sok, Phnom Penh',
          phone: '+85512000031',
          telegramHandle: 'pptechhub',
          latitude: 11.5944,
          longitude: 104.8837,
          verificationTier: 'SITE_VERIFIED' as VerificationTier,
          deliveryEnabled: true,
          deliveryFeeUsd: 2.0,
        },
        {
          slug: 'angkor-daily-siem-reap',
          name: 'Angkor Daily & Tech — Siem Reap',
          nameKm: 'អង្គរ ដេលី សៀមរាប',
          provinceId: siemReap.id,
          districtId: krongSiemReap.id,
          addressLine: 'Sivutha Blvd, Krong Siem Reap',
          phone: '+85512000032',
          telegramHandle: 'angkordaily_sr',
          latitude: 13.3633,
          longitude: 103.8564,
          verificationTier: 'DOCUMENT_VERIFIED' as VerificationTier,
          deliveryEnabled: false,
          deliveryFeeUsd: null,
        },
      ],
    },
  ];

  const branchBySlug: Record<string, { id: string; merchantId: string }> = {};
  const merchantBySlug: Record<string, string> = {};

  for (const m of merchantConfigs) {
    const merchant = await prisma.merchantAccount.upsert({
      where: { slug: m.slug },
      create: {
        slug: m.slug,
        businessName: m.businessName,
        businessNameKm: m.businessNameKm,
        ownerId: m.ownerId,
        status: 'ACTIVE',
        verificationTier: m.verificationTier,
      },
      update: { businessName: m.businessName, businessNameKm: m.businessNameKm, status: 'ACTIVE', verificationTier: m.verificationTier },
    });
    merchantBySlug[m.slug] = merchant.id;

    await prisma.merchantStaff.upsert({
      where: { merchantId_userId: { merchantId: merchant.id, userId: m.ownerId } },
      create: {
        merchantId: merchant.id,
        userId: m.ownerId,
        role: 'OWNER',
        status: 'ACTIVE',
        allBranches: true,
        permissions: [
          'MANAGE_BRANCH',
          'MANAGE_STAFF',
          'MANAGE_LISTINGS',
          'UPDATE_PRICES',
          'UPDATE_STOCK',
          'MANAGE_PROMOTIONS',
          'REPLY_CHAT',
          'REPLY_REVIEWS',
          'VIEW_ANALYTICS',
        ],
        joinedAt: new Date(),
      },
      update: { status: 'ACTIVE' },
    });

    for (const b of m.branches) {
      const branch = await prisma.shopBranch.upsert({
        where: { slug: b.slug },
        create: {
          slug: b.slug,
          name: b.name,
          nameKm: b.nameKm,
          merchantId: merchant.id,
          provinceId: b.provinceId,
          districtId: b.districtId,
          addressLine: b.addressLine,
          phone: b.phone,
          telegramHandle: b.telegramHandle,
          latitude: b.latitude,
          longitude: b.longitude,
          status: 'ACTIVE',
          verificationTier: b.verificationTier,
          deliveryEnabled: b.deliveryEnabled,
          pickupEnabled: true,
          deliveryFeeUsd: b.deliveryFeeUsd,
          hours: {
            create: [1, 2, 3, 4, 5, 6, 7].map((dayOfWeek) => ({ dayOfWeek, openMinute: 7 * 60, closeMinute: 21 * 60 })),
          },
        },
        update: {
          name: b.name,
          nameKm: b.nameKm,
          addressLine: b.addressLine,
          status: 'ACTIVE',
          verificationTier: b.verificationTier,
          deliveryEnabled: b.deliveryEnabled,
          deliveryFeeUsd: b.deliveryFeeUsd,
        },
      });
      branchBySlug[b.slug] = { id: branch.id, merchantId: merchant.id };
    }
  }

  // 7. Products + multi-shop listings (USD and KHR)
  type OfferSpec = { branch: string; currency: Currency; price: number; stock?: StockStatus };
  type ProductSpec = {
    slug: string;
    nameEn: string;
    nameKm: string;
    category: string;
    brand?: string;
    sizeLabel: string;
    description: string;
    imageUrl: string;
    offers: OfferSpec[];
  };

  const catalog: ProductSpec[] = [
    {
      slug: 'lrp-anthelios-uv-50ml',
      nameEn: 'La Roche-Posay Anthelios UVmune 400 SPF50+',
      nameKm: 'ឡេការពារកម្តៅថ្ងៃ La Roche-Posay SPF50+',
      category: 'sunscreen',
      brand: 'la-roche-posay',
      sizeLabel: '50 ml',
      description: 'Lightweight invisible fluid sunscreen for sensitive skin with high UVA/UVB protection.',
      imageUrl: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80',
      offers: [
        { branch: 'lotus-beauty-bkk1', currency: 'USD', price: 18.5 },
        { branch: 'riverside-beauty-daun-penh', currency: 'USD', price: 19.25 },
        { branch: 'demo-mart-center', currency: 'USD', price: 20.0, stock: 'LOW_STOCK' },
      ],
    },
    {
      slug: 'biore-uv-aqua-rich-50g',
      nameEn: 'Biore UV Aqua Rich Watery Essence SPF50+',
      nameKm: 'ឡេការពារកម្តៅថ្ងៃ Biore UV Aqua Rich',
      category: 'sunscreen',
      brand: 'biore',
      sizeLabel: '50 g',
      description: 'Refreshing Japanese watery gel sunscreen that absorbs quickly with no white cast.',
      imageUrl: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80',
      offers: [
        { branch: 'lotus-beauty-bkk1', currency: 'USD', price: 9.5 },
        { branch: 'riverside-beauty-daun-penh', currency: 'USD', price: 10.0 },
        { branch: 'demo-mart-tuol-kouk', currency: 'USD', price: 10.5 },
        { branch: 'angkor-daily-siem-reap', currency: 'USD', price: 11.0 },
      ],
    },
    {
      slug: 'cerave-foaming-cleanser-236ml',
      nameEn: 'CeraVe Foaming Facial Cleanser',
      nameKm: 'ហ្វូមលាងមុខ CeraVe សម្រាប់ស្បែកខ្លាញ់',
      category: 'cleanser',
      brand: 'cerave',
      sizeLabel: '236 ml',
      description: 'Gentle foaming cleanser with ceramides and niacinamide for normal to oily skin.',
      imageUrl: 'https://images.unsplash.com/photo-1556228578-8c89e6adf883?auto=format&fit=crop&w=600&q=80',
      offers: [
        { branch: 'lotus-beauty-bkk1', currency: 'USD', price: 14.0 },
        { branch: 'riverside-beauty-daun-penh', currency: 'USD', price: 14.75 },
        { branch: 'demo-mart-center', currency: 'USD', price: 15.5 },
      ],
    },
    {
      slug: 'kulen-mineral-water-500ml-case',
      nameEn: 'Kulen Natural Mineral Water (Case of 24)',
      nameKm: 'ទឹករ៉ែធម្មជាតិគូលែន ១កេស (២៤ដប)',
      category: 'water',
      brand: 'kulen',
      sizeLabel: '24 x 500 ml',
      description: 'Natural mineral water sourced from Phnom Kulen, Cambodia.',
      imageUrl: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=600&q=80',
      offers: [
        { branch: 'demo-mart-center', currency: 'KHR', price: 24000 },
        { branch: 'demo-mart-tuol-kouk', currency: 'KHR', price: 23500 },
        { branch: 'angkor-daily-siem-reap', currency: 'KHR', price: 22500 },
      ],
    },
    {
      slug: 'vital-drinking-water-500ml',
      nameEn: 'Vital Premium Drinking Water',
      nameKm: 'ទឹកបរិសុទ្ធវីតាល់ ៥០០មល',
      category: 'water',
      brand: 'vital',
      sizeLabel: '500 ml',
      description: 'Purified drinking water in convenient 500 ml bottle.',
      imageUrl: 'https://images.unsplash.com/photo-1616118132534-381148898bb4?auto=format&fit=crop&w=600&q=80',
      offers: [
        { branch: 'demo-mart-center', currency: 'KHR', price: 1000 },
        { branch: 'demo-mart-tuol-kouk', currency: 'KHR', price: 1000 },
        { branch: 'riverside-beauty-daun-penh', currency: 'KHR', price: 1500 },
      ],
    },
    {
      slug: 'angkor-milk-uht-1l',
      nameEn: 'Angkor Milk Fresh UHT Milk',
      nameKm: 'ទឹកដោះគោស្រស់ អង្គរមីល ១លីត្រ',
      category: 'beverages',
      brand: 'angkor-milk',
      sizeLabel: '1 L',
      description: 'Full cream UHT milk produced in Cambodia.',
      imageUrl: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=600&q=80',
      offers: [
        { branch: 'demo-mart-center', currency: 'USD', price: 1.85 },
        { branch: 'demo-mart-tuol-kouk', currency: 'USD', price: 1.8 },
        { branch: 'angkor-daily-siem-reap', currency: 'USD', price: 1.95 },
      ],
    },
    {
      slug: 'brown-arabica-beans-250g',
      nameEn: 'Brown Roastery House Blend Coffee Beans',
      nameKm: 'គ្រាប់កាហ្វេលីង Brown Roastery',
      category: 'coffee-tea',
      brand: 'brown',
      sizeLabel: '250 g',
      description: 'Medium roast Arabica blend roasted locally in Phnom Penh.',
      imageUrl: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=600&q=80',
      offers: [
        { branch: 'demo-mart-center', currency: 'USD', price: 8.5 },
        { branch: 'riverside-beauty-daun-penh', currency: 'USD', price: 8.9 },
      ],
    },
    {
      slug: 'phka-rumduol-jasmine-rice-5kg',
      nameEn: 'Phka Rumduol Premium Jasmine Rice',
      nameKm: 'អង្ករផ្ការំដួលលេខ១ ៥គីឡូក្រាម',
      category: 'rice-grains',
      sizeLabel: '5 kg',
      description: 'Award-winning fragrant Cambodian Phka Rumduol jasmine rice.',
      imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80',
      offers: [
        { branch: 'demo-mart-center', currency: 'USD', price: 6.5 },
        { branch: 'demo-mart-tuol-kouk', currency: 'USD', price: 6.25 },
        { branch: 'angkor-daily-siem-reap', currency: 'USD', price: 6.0 },
      ],
    },
    {
      slug: 'mama-tom-yum-noodles-pack',
      nameEn: 'MAMA Instant Noodles Tom Yum Shrimp (Pack of 10)',
      nameKm: 'មីម៉ាម៉ា រសជាតិតុមយ៉ាំបង្គា (១០កញ្ចប់)',
      category: 'snacks',
      brand: 'mama',
      sizeLabel: '10 x 60 g',
      description: 'Classic spicy and sour Tom Yum shrimp instant noodles.',
      imageUrl: 'https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=600&q=80',
      offers: [
        { branch: 'demo-mart-center', currency: 'KHR', price: 12000 },
        { branch: 'demo-mart-tuol-kouk', currency: 'KHR', price: 11500 },
        { branch: 'angkor-daily-siem-reap', currency: 'KHR', price: 12500 },
      ],
    },
    {
      slug: 'omo-matic-detergent-2-8kg',
      nameEn: 'OMO Matic Liquid Laundry Detergent',
      nameKm: 'ទឹកបោកខោអាវ OMO Matic',
      category: 'household',
      brand: 'omo',
      sizeLabel: '2.8 kg',
      description: 'Front-load and top-load liquid detergent for deep stain removal.',
      imageUrl: 'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?auto=format&fit=crop&w=600&q=80',
      offers: [
        { branch: 'demo-mart-center', currency: 'USD', price: 7.2 },
        { branch: 'demo-mart-tuol-kouk', currency: 'USD', price: 6.95 },
        { branch: 'angkor-daily-siem-reap', currency: 'USD', price: 7.5 },
      ],
    },
    {
      slug: 'anker-nano-65w-gan-charger',
      nameEn: 'Anker Nano II 65W GaN USB-C Charger',
      nameKm: 'ឆ្នាំងសាក Anker Nano II 65W GaN',
      category: 'accessories',
      brand: 'anker',
      sizeLabel: '65W · 3-Port',
      description: 'Compact 3-port GaN fast charger for laptops, tablets, and phones.',
      imageUrl: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=600&q=80',
      offers: [
        { branch: 'pp-tech-hub-sen-sok', currency: 'USD', price: 34.0 },
        { branch: 'angkor-daily-siem-reap', currency: 'USD', price: 36.5 },
        { branch: 'demo-mart-center', currency: 'USD', price: 38.0, stock: 'LOW_STOCK' },
      ],
    },
    {
      slug: 'anker-powercore-10000',
      nameEn: 'Anker PowerCore 10,000mAh Power Bank',
      nameKm: 'ថ្មជំនួយ Anker 10,000mAh',
      category: 'accessories',
      brand: 'anker',
      sizeLabel: '10,000 mAh',
      description: 'Slim high-speed portable charger with USB-C PD.',
      imageUrl: 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=600&q=80',
      offers: [
        { branch: 'pp-tech-hub-sen-sok', currency: 'USD', price: 24.5 },
        { branch: 'angkor-daily-siem-reap', currency: 'USD', price: 26.0 },
      ],
    },
    {
      slug: 'xiaomi-redmi-buds-6-lite',
      nameEn: 'Xiaomi Redmi Buds 6 Lite ANC',
      nameKm: 'កាសប្ល៊ូធូស Xiaomi Redmi Buds 6 Lite',
      category: 'accessories',
      brand: 'xiaomi',
      sizeLabel: '40dB ANC',
      description: 'Wireless earbuds with active noise cancellation and 38-hour battery life.',
      imageUrl: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=600&q=80',
      offers: [
        { branch: 'pp-tech-hub-sen-sok', currency: 'USD', price: 19.0 },
        { branch: 'angkor-daily-siem-reap', currency: 'USD', price: 21.0 },
      ],
    },
    {
      slug: 'xiaomi-smart-air-purifier-4',
      nameEn: 'Xiaomi Smart Air Purifier 4 Compact',
      nameKm: 'ម៉ាស៊ីនបន្សុទ្ធខ្យល់ Xiaomi 4 Compact',
      category: 'electronics',
      brand: 'xiaomi',
      sizeLabel: 'HEPA Filter',
      description: 'Quiet tabletop HEPA air purifier with app control.',
      imageUrl: 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?auto=format&fit=crop&w=600&q=80',
      offers: [
        { branch: 'pp-tech-hub-sen-sok', currency: 'USD', price: 79.0 },
        { branch: 'angkor-daily-siem-reap', currency: 'USD', price: 84.0, stock: 'PREORDER' },
      ],
    },
  ];

  const listingByKey: Record<string, string> = {};

  for (const item of catalog) {
    const product = await prisma.product.upsert({
      where: { slug: item.slug },
      create: {
        slug: item.slug,
        nameEn: item.nameEn,
        nameKm: item.nameKm,
        description: item.description,
        sizeLabel: item.sizeLabel,
        categoryId: catIds[item.category]!,
        brandId: item.brand ? brandIds[item.brand] : null,
        status: 'ACTIVE',
      },
      update: {
        nameEn: item.nameEn,
        nameKm: item.nameKm,
        description: item.description,
        sizeLabel: item.sizeLabel,
        brandId: item.brand ? brandIds[item.brand] : null,
      },
    });

    const media = await prisma.mediaAsset.upsert({
      where: { storageKey: `seed:product:${item.slug}` },
      create: {
        storageKey: `seed:product:${item.slug}`,
        url: item.imageUrl,
        type: 'IMAGE',
        visibility: 'PUBLIC',
        mimeType: 'image/jpeg',
        sizeBytes: 0,
      },
      update: { url: item.imageUrl },
    });
    await prisma.productMedia.upsert({
      where: { productId_mediaId: { productId: product.id, mediaId: media.id } },
      create: { productId: product.id, mediaId: media.id, isPrimary: true, sortOrder: 0 },
      update: { isPrimary: true },
    });

    for (const offer of item.offers) {
      const b = branchBySlug[offer.branch]!;
      const priceUsd = offer.currency === 'USD' ? offer.price : Math.max(0.01, Math.round((offer.price / fx) * 100) / 100);
      const priceKhr = offer.currency === 'KHR' ? offer.price : Math.max(100, Math.round((offer.price * fx) / 100) * 100);
      const listing = await prisma.branchListing.upsert({
        where: { branchId_productId: { branchId: b.id, productId: product.id } },
        create: {
          branchId: b.id,
          merchantId: b.merchantId,
          productId: product.id,
          exchangeRateId: rate.id,
          originalCurrency: offer.currency,
          priceUsd,
          priceKhr,
          stockStatus: offer.stock ?? 'IN_STOCK',
          verifiedVotes: 3,
        },
        update: { stockStatus: offer.stock ?? 'IN_STOCK' },
      });
      listingByKey[`${offer.branch}:${item.slug}`] = listing.id;
    }
  }

  // 8. Active promotions (idempotent by merchant + title)
  const ensurePromo = async (
    merchantSlug: string,
    title: string,
    titleKm: string,
    type: 'PERCENTAGE' | 'FIXED_USD',
    value: number,
    listingKeys: string[],
  ) => {
    const merchantId = merchantBySlug[merchantSlug]!;
    const existing = await prisma.promotion.findFirst({ where: { merchantId, title } });
    if (existing) return;
    const now = new Date();
    const endsAt = new Date(now.getTime() + 30 * 86_400_000);
    const promo = await prisma.promotion.create({
      data: {
        merchantId,
        title,
        titleKm,
        type,
        percentOff: type === 'PERCENTAGE' ? value : null,
        amountOffUsd: type === 'FIXED_USD' ? value : null,
        status: 'ACTIVE',
        startsAt: new Date(now.getTime() - 3600_000),
        endsAt,
      },
    });
    await prisma.promotionItem.createMany({
      data: listingKeys.map((k) => ({ promotionId: promo.id, listingId: listingByKey[k]!, merchantId })),
    });
  };

  await ensurePromo('lotus-beauty', '15% Off Sunscreen Week', 'បញ្ចុះតម្លៃ ១៥% ឡេការពារកម្តៅថ្ងៃ', 'PERCENTAGE', 15, [
    'lotus-beauty-bkk1:lrp-anthelios-uv-50ml',
    'lotus-beauty-bkk1:biore-uv-aqua-rich-50g',
  ]);
  await ensurePromo('pp-tech-hub', '$3 Off Anker Fast Chargers', 'បញ្ចុះតម្លៃ $3 ឆ្នាំងសាក Anker', 'FIXED_USD', 3, [
    'pp-tech-hub-sen-sok:anker-nano-65w-gan-charger',
  ]);

  // 9. Sample reviews (updates branch ratings via DB trigger)
  const reviews = [
    {
      authorId: buyer1.id,
      branch: 'lotus-beauty-bkk1',
      rating: 5,
      title: 'Authentic products',
      body: 'Friendly staff and genuine French skincare.',
    },
    { authorId: buyer2.id, branch: 'lotus-beauty-bkk1', rating: 4, title: 'Fast delivery', body: 'Delivered in BKK1 within 30 minutes.' },
    {
      authorId: buyer1.id,
      branch: 'demo-mart-center',
      rating: 5,
      title: 'Great everyday prices',
      body: 'Always well stocked on water and rice.',
    },
    {
      authorId: buyer2.id,
      branch: 'pp-tech-hub-sen-sok',
      rating: 5,
      title: 'Genuine Anker gear',
      body: 'Checked the warranty code and works great.',
    },
  ];
  for (const r of reviews) {
    const branchId = branchBySlug[r.branch]!.id;
    const exists = await prisma.review.findFirst({ where: { authorId: r.authorId, branchId, productId: null } });
    if (!exists) {
      await prisma.review.create({
        data: { authorId: r.authorId, branchId, rating: r.rating, title: r.title, body: r.body, status: 'PUBLISHED' },
      });
    }
  }

  // 10. Sample daily stats so "Trending products" is populated immediately
  const today = new Date(new Date().toISOString().slice(0, 10));
  const trendingKeys = [
    ['lotus-beauty-bkk1:lrp-anthelios-uv-50ml', 48, 34, 9],
    ['pp-tech-hub-sen-sok:anker-nano-65w-gan-charger', 41, 29, 7],
    ['demo-mart-center:phka-rumduol-jasmine-rice-5kg', 37, 25, 5],
    ['lotus-beauty-bkk1:biore-uv-aqua-rich-50g', 32, 22, 6],
  ] as const;
  for (const [key, views, uniqueViewers, chatShares] of trendingKeys) {
    const listingId = listingByKey[key];
    if (!listingId) continue;
    await prisma.listingDailyStat.upsert({
      where: { listingId_date: { listingId, date: today } },
      create: { listingId, date: today, views, uniqueViewers, chatShares },
      update: { views, uniqueViewers, chatShares },
    });
  }

  console.log(
    `Seed complete: 3 provinces, 6 districts, ${Object.keys(catIds).length} categories, ${brands.length} brands, ${Object.keys(branchBySlug).length} branches, ${catalog.length} products, ${Object.keys(listingByKey).length} listings.`,
  );
  console.log(`Demo accounts (password: ${demoPasswordPlain}):`);
  console.log('  Merchant: +85512000001, +85512000002, +85512000003');
  console.log('  Buyer:    +85512000004, +85512000005');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
