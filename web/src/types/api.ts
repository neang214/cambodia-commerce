export type Locale = 'KM' | 'EN' | 'ZH';
export type Currency = 'USD' | 'KHR';
export type UserRole = 'BUYER' | 'MERCHANT' | 'MODERATOR' | 'ADMIN';
export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'PREORDER' | 'UNKNOWN';
export type VerificationTier = 'UNVERIFIED' | 'PHONE_VERIFIED' | 'DOCUMENT_VERIFIED' | 'SITE_VERIFIED';

export interface User {
  id: string;
  phone: string | null;
  email: string | null;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
  locale: Locale;
  preferredCurrency: Currency;
  phoneVerified: boolean;
  emailVerified: boolean;
  createdAt: string;
}

export interface StaffMembership {
  id: string;
  merchantId: string;
  role: 'OWNER' | 'MANAGER' | 'STAFF';
  status: 'INVITED' | 'ACTIVE' | 'REVOKED';
  permissions: string[];
  allBranches: boolean;
  merchant: { id: string; businessName: string; status: string };
  branchAccess: { branchId: string }[];
}

export interface MeResponse extends User {
  memberships: StaffMembership[];
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface CategoryNode {
  id: string;
  parentId: string | null;
  slug: string;
  path: string;
  nameEn: string;
  nameKm: string;
  iconUrl: string | null;
  requiresAuthenticityCheck: boolean;
  children: CategoryNode[];
}

export interface ProductSearchHit {
  id: string;
  slug: string;
  nameEn: string;
  nameKm: string | null;
  sizeLabel: string | null;
  authenticityRisk: string;
  brand: string | null;
  imageUrl: string | null;
  minPriceUsd: string | null;
  minPriceKhr: number | null;
  shopCount: number;
}

export interface ProductSearchResponse {
  data: ProductSearchHit[];
  page: number;
  total: number;
  searchId: string | null;
}

export interface SimilarProduct {
  product: {
    id: string;
    slug: string;
    nameEn: string;
    nameKm: string | null;
    sizeLabel: string | null;
    brand: string | null;
    imageUrl: string | null;
  };
  match: 'SAME' | 'SIMILAR';
  offer: {
    listingId: string;
    priceUsd: string;
    priceKhr: number;
    stockStatus: StockStatus;
    distanceM: number | null;
    branch: { id: string; name: string; nameKm: string | null; slug: string; addressLine: string | null };
  };
  shopCount: number;
  unitPriceUsd: string | null;
  per: '100 ml' | '100 g' | null;
}

export interface SimilarProductsResponse {
  base: {
    sizeLabel: string | null;
    minPriceUsd: string | null;
    minPriceKhr: number | null;
    unitPriceUsd: string | null;
    per: '100 ml' | '100 g' | null;
  };
  data: SimilarProduct[];
}

export interface ProductDetail {
  id: string;
  slug: string;
  nameEn: string;
  nameKm: string | null;
  description: string | null;
  sizeLabel: string | null;
  barcode: string | null;
  authenticityRisk: string;
  attributes: Record<string, unknown> | null;
  brand: { id: string; name: string; originCountry: string | null } | null;
  category: { id: string; nameEn: string; nameKm: string; path: string; requiresAuthenticityCheck: boolean };
  media: { media: { url: string } }[];
  attributeDefinitions: { key: string; labelEn: string; labelKm: string | null; unit: string | null }[];
}

export interface ProductOffer {
  listingId: string;
  branch: {
    id: string;
    name: string;
    nameKm: string | null;
    slug: string;
    latitude: number;
    longitude: number;
    addressLine: string;
    ratingAvg: string;
    ratingCount: number;
    verificationTier: VerificationTier;
    deliveryEnabled: boolean;
    pickupEnabled: boolean;
    deliveryFeeUsd?: string | null;
    deliveryFeeKhr?: number | null;
    merchant?: { businessName: string; logoUrl: string | null };
  };
  distanceM: number | null;
  originalCurrency: Currency;
  priceUsd: string;
  priceKhr: number;
  finalPriceUsd: string;
  finalPriceKhr: number;
  promotionId: string | null;
  bundles: { promotionId: string; title: string; quantity: number; freeQuantity: number }[];
  stockStatus: StockStatus;
  priceUpdatedAt: string;
  verifiedVotes: number;
  disputedVotes: number;
}

export interface NearbyBranch {
  id: string;
  name: string;
  nameKm: string | null;
  slug: string;
  addressLine: string;
  latitude: number;
  longitude: number;
  ratingAvg: string;
  ratingCount: number;
  verificationTier: VerificationTier;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  distanceM: number;
  isOpenNow: boolean;
}

export interface BranchDetail {
  id: string;
  merchantId: string;
  name: string;
  nameKm: string | null;
  slug: string;
  description: string | null;
  phone: string | null;
  telegramHandle: string | null;
  telegramUrl: string | null;
  khqrPayload: string | null;
  addressLine: string;
  addressLineKm: string | null;
  landmarkNotes: string | null;
  latitude: number;
  longitude: number;
  ratingAvg: string;
  ratingCount: number;
  verificationTier: VerificationTier;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  deliveryFeeUsd: string | null;
  deliveryFeeKhr: number | null;
  isOpenNow: boolean;
  merchant: {
    id: string;
    businessName: string;
    businessNameKm: string | null;
    logoUrl: string | null;
    verificationTier: VerificationTier;
  };
  hours: { dayOfWeek: number; openMinute: number; closeMinute: number }[];
  specialHours?: { date: string; isClosed: boolean; openMinute: number | null; closeMinute: number | null; note: string | null }[];
  media: { isCover: boolean; media: { url: string } }[];
}

export interface BranchListingItem {
  id: string;
  branchId: string;
  productId: string;
  originalCurrency: Currency;
  priceUsd: string;
  priceKhr: number;
  finalPriceUsd: string;
  finalPriceKhr: number;
  promotionId: string | null;
  stockStatus: StockStatus;
  priceUpdatedAt: string;
  isStale: boolean;
  product: {
    id: string;
    nameEn: string;
    nameKm: string | null;
    slug: string;
    sizeLabel: string | null;
    media: { media: { url: string } }[];
  };
}

export interface TrendingProduct {
  id: string;
  slug: string;
  nameEn: string;
  nameKm: string | null;
  imageUrl?: string | null;
  minPriceUsd?: string | null;
  minPriceKhr?: number | null;
  shopCount?: number;
  viewers: number;
  chatShares: number;
}

export interface ChatRoom {
  id: string;
  buyerId: string;
  branchId: string;
  viewerSide?: 'BUYER' | 'MERCHANT';
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  buyerUnreadCount: number;
  merchantUnreadCount: number;
  buyerMuted?: boolean;
  merchantMuted?: boolean;
  buyerBlocked: boolean;
  merchantBlocked: boolean;
  buyer?: { id: string; displayName: string; avatarUrl: string | null };
  branch?: { id: string; name: string; nameKm: string | null; slug: string; merchant: { logoUrl: string | null } };
}

export interface ChatListingSnapshot {
  productId: string;
  nameEn: string;
  nameKm: string | null;
  branchName: string;
  imageUrl: string | null;
  priceUsd: string;
  priceKhr: number;
  originalCurrency: Currency;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderSide: 'BUYER' | 'MERCHANT' | 'SYSTEM';
  type: 'TEXT' | 'IMAGE' | 'RECEIPT' | 'LISTING_CARD' | 'SYSTEM';
  body: string | null;
  listingId?: string | null;
  listingSnapshot?: ChatListingSnapshot | null;
  replyTo?: {
    id: string;
    body: string | null;
    senderSide: 'BUYER' | 'MERCHANT' | 'SYSTEM';
    type: string;
    deletedAt: string | null;
  } | null;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  readAt: string | null;
  attachments?: { mediaId: string; kind: string; media?: { mimeType: string } }[];
  reactions: { userId: string; emoji: string }[];
}

export interface MerchantAccount {
  id: string;
  businessName: string;
  businessNameKm: string | null;
  slug: string;
  status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
  verificationTier: VerificationTier;
  logoUrl: string | null;
  createdAt: string;
}

export interface MerchantInsights {
  since: string;
  daily: { date: string; views: number; viewers: number; chatShares: number }[];
  topListings: { listingId: string; nameEn: string; nameKm?: string | null; branchName: string; views: number; chatShares: number }[];
  aboveMarket: { listingId: string; nameEn: string; nameKm?: string | null; priceUsd: string; marketLowUsd: string }[];
  unmetSearches: { query: string; visitors: number }[];
}

export interface ExchangeRate {
  id: string;
  khrPerUsd: string;
  source: string;
  effectiveFrom: string;
}

export interface PriceSnapshot {
  originalCurrency: Currency;
  priceUsd: string;
  priceKhr: number;
  source: string;
  recordedAt: string;
}

export interface BranchReview {
  id: string;
  branchId: string;
  productId: string | null;
  rating: number;
  title: string | null;
  body: string | null;
  authenticityBadge: string;
  merchantReply: string | null;
  merchantRepliedAt: string | null;
  createdAt: string;
  author: { id: string; displayName: string; avatarUrl: string | null };
  media: { media: { url: string } }[];
}

export interface BranchPromotion {
  id: string;
  title: string;
  titleKm: string | null;
  description: string | null;
  type: 'PERCENTAGE' | 'FIXED_USD' | 'FIXED_KHR' | 'BUNDLE';
  percentOff: string | null;
  amountOffUsd: string | null;
  amountOffKhr: number | null;
  endsAt: string;
}

export interface SavedLocation {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  address: string | null;
  isDefault: boolean;
}

export interface StockAlertItem {
  id: string;
  productId: string;
  listingId: string | null;
  type: 'RESTOCK' | 'TARGET_PRICE' | 'PRICE_DROP';
  status: 'ACTIVE' | 'PAUSED' | 'TRIGGERED' | 'CANCELLED';
  targetCurrency: Currency | null;
  targetPriceUsd: string | null;
  targetPriceKhr: number | null;
  product: {
    id: string;
    nameEn: string;
    nameKm: string | null;
    slug: string;
    media?: { media: { url: string } }[];
  };
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

export interface SessionItem {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface ManagedListing {
  id: string;
  branchId: string;
  productId: string;
  originalCurrency: Currency;
  priceUsd: string;
  priceKhr: number;
  stockStatus: StockStatus;
  isActive: boolean;
  priceUpdatedAt: string;
  product: {
    id: string;
    nameEn: string;
    nameKm: string | null;
    slug: string;
    sizeLabel: string | null;
    media?: { media: { url: string } }[];
  };
}

export interface MerchantBranch {
  id: string;
  name: string;
  nameKm: string | null;
  slug: string;
  addressLine: string;
  status: string;
  verificationTier: VerificationTier;
  ratingAvg: string;
  ratingCount: number;
}
