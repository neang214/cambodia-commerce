import type { Locale } from '../types/api';
import * as product from './strings/product';
import * as insights from './strings/insights';
import * as buyer from './strings/buyer';
import * as account from './strings/account';
import * as branch from './strings/branch';
import * as merchant from './strings/merchant';
import * as admin from './strings/admin';

const baseEn = {
  brand: 'Cambodia Commerce',
  catalog: 'Catalog',
  compare: 'Basket',
  searchPlaceholder: 'Search products, brands, or barcode',
  search: 'Search',
  nearby: 'Nearby Shops',
  chat: 'Chat',
  merchant: 'Merchant',
  admin: 'Admin',
  account: 'Account',
  settings: 'Settings',
  signIn: 'Sign in',
  signOut: 'Sign out',
  heroTitle: 'Transparent local prices — no "inbox for price"',
  heroSubtitle: 'Check real USD & KHR stock near you, compare your whole basket at verified shops, and pay straight via KHQR',
  pillarVerified: 'Verified authentic shops',
  pillarBasket: 'Compare basket savings',
  pillarKhqr: 'Direct shop KHQR',
  categories: 'Categories',
  trendingProducts: 'Trending products',
  trendingSearches: 'Popular searches',
  allCategories: 'All',
  shops: 'shops',
  openNow: 'Open now',
  closed: 'Closed',
  comparePrices: 'Compare shops',
  similarProducts: 'Similar products',
  startChat: 'Message shop',
  addToBasket: 'Add to basket',
  inBasket: 'In basket',
  useMyLocation: 'Use my location',
  delivery: 'Delivery',
  inStockOnly: 'In stock only',
  lowestPrice: 'Lowest price',
  newest: 'Newest',
  relevance: 'Relevance',
  items: 'items',
  payByKhqr: 'Pay with KHQR',
  scanToPay: 'Scan with any Cambodian banking app',
  offlineNotice: 'You are offline. Showing saved data, so prices may be out of date.',
} as const;

const EN = {
  ...baseEn,
  ...product.en,
  ...insights.en,
  ...buyer.en,
  ...account.en,
  ...branch.en,
  ...merchant.en,
  ...admin.en,
} as const;

export type DictKey = keyof typeof EN;
type Partial_ = Partial<Record<DictKey, string>>;

const baseKm: Partial<Record<keyof typeof baseEn, string>> = {
  brand: 'ពាណិជ្ជកម្មកម្ពុជា',
  catalog: 'ទំនិញ',
  compare: 'កន្ត្រកប្រៀបធៀប',
  searchPlaceholder: 'ស្វែងរកផលិតផល ម៉ាក ឬបាកូដ',
  search: 'ស្វែងរក',
  nearby: 'ហាងក្បែរអ្នក',
  chat: 'ជជែក',
  merchant: 'អ្នកលក់',
  admin: 'អ្នកគ្រប់គ្រង',
  account: 'គណនី',
  settings: 'ការកំណត់',
  signIn: 'ចូលគណនី',
  signOut: 'ចាកចេញ',
  heroTitle: 'តម្លៃពិតនៅហាងក្បែរអ្នក — មិនបាច់ឆាតសួរតម្លៃ',
  heroSubtitle: 'ពិនិត្យស្តុកពិតជាដុល្លារ និងរៀល ប្រៀបធៀបកន្ត្រកទំនិញនៅហាងដែលបានផ្ទៀងផ្ទាត់ រួចបង់ផ្ទាល់តាម KHQR',
  pillarVerified: 'ហាងពិតបានផ្ទៀងផ្ទាត់',
  pillarBasket: 'ប្រៀបធៀបសន្សំកន្ត្រក',
  pillarKhqr: 'បង់ផ្ទាល់តាម KHQR ហាង',
  categories: 'ប្រភេទទំនិញ',
  trendingProducts: 'ផលិតផលពេញនិយម',
  trendingSearches: 'ការស្វែងរកពេញនិយម',
  allCategories: 'ទាំងអស់',
  shops: 'ហាង',
  openNow: 'កំពុងបើក',
  closed: 'បិទហើយ',
  comparePrices: 'ប្រៀបធៀបហាង',
  similarProducts: 'ផលិតផលស្រដៀងគ្នា',
  startChat: 'ផ្ញើសារទៅហាង',
  addToBasket: 'ដាក់កន្ត្រកប្រៀបធៀប',
  inBasket: 'មានក្នុងកន្ត្រក',
  useMyLocation: 'ប្រើទីតាំងខ្ញុំ',
  delivery: 'ដឹកជញ្ជូន',
  inStockOnly: 'មានក្នុងស្តុកប៉ុណ្ណោះ',
  lowestPrice: 'តម្លៃទាបបំផុត',
  newest: 'ថ្មីបំផុត',
  relevance: 'ពាក់ព័ន្ធបំផុត',
  items: 'មុខទំនិញ',
  payByKhqr: 'បង់ប្រាក់តាម KHQR',
  scanToPay: 'ស្កេនដោយកម្មវិធីធនាគារកម្ពុជាណាមួយ',
  offlineNotice: 'អ្នកគ្មានអ៊ីនធឺណិត។ កំពុងបង្ហាញទិន្នន័យដែលបានរក្សាទុក ដូច្នេះតម្លៃអាចហួសសម័យ។',
};

const KM: Partial_ = {
  ...baseKm,
  ...product.km,
  ...insights.km,
  ...buyer.km,
  ...account.km,
  ...branch.km,
  ...merchant.km,
  ...admin.km,
};

const baseZh: Partial<Record<keyof typeof baseEn, string>> = {
  brand: '柬埔寨比价商城',
  catalog: '商品目录',
  compare: '比价篮',
  searchPlaceholder: '搜索商品、品牌或条形码…',
  search: '搜索',
  nearby: '附近商铺',
  chat: '聊天',
  merchant: '商家中心',
  admin: '管理后台',
  account: '账户',
  settings: '设置',
  signIn: '登录',
  signOut: '退出',
  heroTitle: '透明本地商铺价格 — 无需私信询价',
  heroSubtitle: '查看附近真实美元与瑞尔库存，比价整篮商品，前往认证商铺并直接扫码 KHQR 付款',
  pillarVerified: '认证正品商铺',
  pillarBasket: '整篮比价省钱',
  pillarKhqr: '商铺 KHQR 直付',
  categories: '分类',
  trendingProducts: '热门商品',
  trendingSearches: '热门搜索',
  allCategories: '全部',
  shops: '家商铺',
  openNow: '营业中',
  closed: '已打烊',
  comparePrices: '商铺比价',
  similarProducts: '相似商品',
  startChat: '联系商家',
  addToBasket: '加入比价篮',
  inBasket: '已在比价篮',
  useMyLocation: '使用我的位置',
  delivery: '支持配送',
  inStockOnly: '仅看有货',
  lowestPrice: '最低价格',
  newest: '最新上架',
  relevance: '综合排序',
  items: '件商品',
  payByKhqr: 'KHQR 扫码支付',
  scanToPay: '使用任意柬埔寨银行应用扫码',
  offlineNotice: '当前处于离线状态，显示的是已保存的数据，价格可能已过期。',
};

const ZH: Partial_ = {
  ...baseZh,
  ...(product.zh ?? {}),
  ...(insights.zh ?? {}),
  ...(buyer.zh ?? {}),
  ...(account.zh ?? {}),
  ...(branch.zh ?? {}),
  ...(merchant.zh ?? {}),
  ...(admin.zh ?? {}),
};

const dict: Record<Locale, Partial_> = { EN, KM, ZH };

export function t(locale: Locale, key: DictKey): string {
  return dict[locale][key] ?? EN[key];
}

/** Like `t`, but fills `{name}` placeholders, e.g. tf(locale, 'offersCount', { n: 3 }). */
export function tf(locale: Locale, key: DictKey, vars: Record<string, string | number>): string {
  return t(locale, key).replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export function localizedName(locale: Locale, nameEn: string, nameKm?: string | null): string {
  if (locale === 'KM' && nameKm) return nameKm;
  return nameEn;
}

const LOCALES: readonly Locale[] = ['EN', 'KM', 'ZH'];
export const isLocale = (v: unknown): v is Locale => LOCALES.includes(v as Locale);

/**
 * Picks the first-visit language. Khmer if the browser lists it, Chinese if it is listed,
 * otherwise Khmer for devices set to Phnom Penh time (many Cambodians keep an English phone UI), else English.
 * A saved choice always wins over this; the language switcher stays available.
 */
export function detectLocale(languages: readonly string[], timeZone?: string): Locale {
  const codes = languages.map((l) => l.toLowerCase());
  if (codes.some((c) => c.startsWith('km'))) return 'KM';
  if (codes.some((c) => c.startsWith('zh'))) return 'ZH';
  return timeZone === 'Asia/Phnom_Penh' ? 'KM' : 'EN';
}

export function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem('cc_locale');
    if (isLocale(saved)) return saved;
  } catch {
    // storage blocked: fall through to detection
  }
  try {
    return detectLocale(
      navigator.languages?.length ? navigator.languages : [navigator.language],
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
  } catch {
    return 'EN';
  }
}
