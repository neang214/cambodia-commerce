import type { Locale } from '../types/api';

const dict = {
  EN: {
    brand: 'Cambodia Commerce',
    searchPlaceholder: 'Search products, brands, or barcode…',
    search: 'Search',
    nearby: 'Nearby Shops',
    chat: 'Chat',
    merchant: 'Merchant',
    signIn: 'Sign in',
    signOut: 'Sign out',
    heroTitle: 'Compare local prices across Cambodia',
    heroSubtitle: 'Find real-time USD & KHR prices, verified shops near you, and message merchants directly.',
    categories: 'Categories',
    trendingProducts: 'Trending products',
    trendingSearches: 'Popular searches',
    allCategories: 'All',
    shops: 'shops',
    openNow: 'Open now',
    closed: 'Closed',
    comparePrices: 'Price comparison',
    startChat: 'Message shop',
  },
  KM: {
    brand: 'ពាណិជ្ជកម្មកម្ពុជា',
    searchPlaceholder: 'ស្វែងរកផលិតផល ម៉ាក ឬបាកូដ…',
    search: 'ស្វែងរក',
    nearby: 'ហាងក្បែរអ្នក',
    chat: 'ជជែក',
    merchant: 'អ្នកលក់',
    signIn: 'ចូលគណនី',
    signOut: 'ចាកចេញ',
    heroTitle: 'ប្រៀបធៀបតម្លៃទំនិញក្នុងស្រុកនៅកម្ពុជា',
    heroSubtitle: 'ស្វែងរកតម្លៃជាដុល្លារ និងរៀល ហាងដែលបានផ្ទៀងផ្ទាត់ក្បែរអ្នក និងជជែកផ្ទាល់ជាមួយហាង។',
    categories: 'ប្រភេទទំនិញ',
    trendingProducts: 'ផលិតផលពេញនិយម',
    trendingSearches: 'ការស្វែងរកពេញនិយម',
    allCategories: 'ទាំងអស់',
    shops: 'ហាង',
    openNow: 'កំពុងបើក',
    closed: 'បិទហើយ',
    comparePrices: 'ប្រៀបធៀបតម្លៃ',
    startChat: 'ផ្ញើសារទៅហាង',
  },
  ZH: {
    brand: '柬埔寨比价商城',
    searchPlaceholder: '搜索商品、品牌或条形码…',
    search: '搜索',
    nearby: '附近商铺',
    chat: '聊天',
    merchant: '商家中心',
    signIn: '登录',
    signOut: '退出',
    heroTitle: '对比柬埔寨本地商铺实时价格',
    heroSubtitle: '查看美元与瑞尔双币价格、附近认证商铺，并直接与商家在线沟通。',
    categories: '分类',
    trendingProducts: '热门商品',
    trendingSearches: '热门搜索',
    allCategories: '全部',
    shops: '家商铺',
    openNow: '营业中',
    closed: '已打烊',
    comparePrices: '比价列表',
    startChat: '联系商家',
  },
} as const;

export type DictKey = keyof typeof dict.EN;

export function t(locale: Locale, key: DictKey): string {
  return dict[locale][key] ?? dict.EN[key];
}

export function localizedName(locale: Locale, nameEn: string, nameKm?: string | null): string {
  if (locale === 'KM' && nameKm) return nameKm;
  return nameEn;
}
