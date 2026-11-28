-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "citext";

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "postgis";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('BUYER', 'MERCHANT', 'MODERATOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'BANNED', 'DELETED');

-- CreateEnum
CREATE TYPE "Locale" AS ENUM ('KM', 'EN', 'ZH');

-- CreateEnum
CREATE TYPE "Currency" AS ENUM ('USD', 'KHR');

-- CreateEnum
CREATE TYPE "AuthProvider" AS ENUM ('PHONE', 'EMAIL', 'TELEGRAM', 'GOOGLE', 'FACEBOOK', 'APPLE');

-- CreateEnum
CREATE TYPE "OtpPurpose" AS ENUM ('SIGN_UP', 'SIGN_IN', 'RESET_PASSWORD', 'VERIFY_CONTACT');

-- CreateEnum
CREATE TYPE "DevicePlatform" AS ENUM ('IOS', 'ANDROID', 'WEB');

-- CreateEnum
CREATE TYPE "PushProvider" AS ENUM ('FCM', 'APNS', 'WEB_PUSH');

-- CreateEnum
CREATE TYPE "ZoneLevel" AS ENUM ('PROVINCE', 'DISTRICT', 'COMMUNE');

-- CreateEnum
CREATE TYPE "ZoneType" AS ENUM ('CAPITAL', 'PROVINCE', 'KHAN', 'KRONG', 'SROK', 'SANGKAT', 'KHUM');

-- CreateEnum
CREATE TYPE "MerchantStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'CLOSED');

-- CreateEnum
CREATE TYPE "StaffRole" AS ENUM ('OWNER', 'MANAGER', 'STAFF');

-- CreateEnum
CREATE TYPE "StaffStatus" AS ENUM ('INVITED', 'ACTIVE', 'REVOKED');

-- CreateEnum
CREATE TYPE "StaffPermission" AS ENUM ('MANAGE_BRANCH', 'MANAGE_STAFF', 'MANAGE_LISTINGS', 'UPDATE_PRICES', 'UPDATE_STOCK', 'MANAGE_PROMOTIONS', 'REPLY_CHAT', 'REPLY_REVIEWS', 'VIEW_ANALYTICS');

-- CreateEnum
CREATE TYPE "VerificationTier" AS ENUM ('UNVERIFIED', 'PHONE_VERIFIED', 'DOCUMENT_VERIFIED', 'SITE_VERIFIED');

-- CreateEnum
CREATE TYPE "BranchStatus" AS ENUM ('DRAFT', 'ACTIVE', 'TEMPORARILY_CLOSED', 'SUSPENDED', 'CLOSED');

-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT');

-- CreateEnum
CREATE TYPE "MediaVisibility" AS ENUM ('PUBLIC', 'PRIVATE');

-- CreateEnum
CREATE TYPE "AttributeType" AS ENUM ('TEXT', 'NUMBER', 'BOOLEAN', 'SELECT', 'MULTI_SELECT', 'DATE');

-- CreateEnum
CREATE TYPE "BarcodeType" AS ENUM ('EAN_8', 'EAN_13', 'UPC_A', 'UPC_E', 'GTIN_14');

-- CreateEnum
CREATE TYPE "AuthenticityRisk" AS ENUM ('NONE', 'LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('PENDING_REVIEW', 'ACTIVE', 'MERGED', 'REJECTED');

-- CreateEnum
CREATE TYPE "StockStatus" AS ENUM ('IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'PREORDER', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "PriceSource" AS ENUM ('MERCHANT', 'BULK_IMPORT', 'MODERATOR', 'FX_SYNC', 'CROWDSOURCED');

-- CreateEnum
CREATE TYPE "PromotionType" AS ENUM ('PERCENTAGE', 'FIXED_USD', 'FIXED_KHR', 'BUNDLE');

-- CreateEnum
CREATE TYPE "PromotionStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'ENDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AlertType" AS ENUM ('RESTOCK', 'TARGET_PRICE', 'PRICE_DROP');

-- CreateEnum
CREATE TYPE "AlertStatus" AS ENUM ('ACTIVE', 'PAUSED', 'TRIGGERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('PRICE_DROP', 'RESTOCK', 'CHAT_MESSAGE', 'REVIEW_REPLY', 'VERIFICATION_UPDATE', 'MODERATION_UPDATE', 'PROMOTION', 'SYSTEM');

-- CreateEnum
CREATE TYPE "PriceVoteType" AS ENUM ('VERIFIED', 'OUTDATED', 'WRONG_ITEM');

-- CreateEnum
CREATE TYPE "VoteStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AuthenticityBadge" AS ENUM ('NONE', 'PHOTO_PROOF', 'RECEIPT_VERIFIED', 'AUTHENTICITY_VERIFIED');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'PUBLISHED', 'HIDDEN', 'REMOVED');

-- CreateEnum
CREATE TYPE "VerificationType" AS ENUM ('MERCHANT_IDENTITY', 'BUSINESS_LICENSE', 'BRANCH_LOCATION', 'PRODUCT_AUTHENTICITY', 'BRAND_AUTHORIZATION');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'IN_REVIEW', 'NEEDS_MORE_INFO', 'APPROVED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('NATIONAL_ID', 'PASSPORT', 'BUSINESS_REGISTRATION', 'TAX_CERTIFICATE', 'STORE_PHOTO', 'SUPPLIER_INVOICE', 'IMPORT_CERTIFICATE', 'DISTRIBUTOR_LETTER', 'PRODUCT_PHOTO', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('FAKE_LISTING', 'COUNTERFEIT', 'WRONG_PRICE', 'EXPIRED_PRODUCT', 'SPAM', 'HARASSMENT', 'SCAM', 'INAPPROPRIATE_CONTENT', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportTargetType" AS ENUM ('USER', 'BRANCH', 'PRODUCT', 'LISTING', 'REVIEW', 'MESSAGE');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'ACTION_TAKEN', 'DISMISSED');

-- CreateEnum
CREATE TYPE "Priority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "SenderSide" AS ENUM ('BUYER', 'MERCHANT', 'SYSTEM');

-- CreateEnum
CREATE TYPE "MessageType" AS ENUM ('TEXT', 'IMAGE', 'RECEIPT', 'LISTING_CARD', 'SYSTEM');

-- CreateEnum
CREATE TYPE "AttachmentKind" AS ENUM ('IMAGE', 'RECEIPT', 'FILE');

-- CreateEnum
CREATE TYPE "ViewSource" AS ENUM ('SEARCH', 'MAP', 'CATEGORY', 'BRANCH_PAGE', 'CHAT', 'SHARE', 'DIRECT');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "phone" VARCHAR(20),
    "email" CITEXT,
    "passwordHash" TEXT,
    "displayName" VARCHAR(120) NOT NULL,
    "avatarUrl" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'BUYER',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "locale" "Locale" NOT NULL DEFAULT 'KM',
    "preferredCurrency" "Currency" NOT NULL DEFAULT 'USD',
    "phoneVerifiedAt" TIMESTAMPTZ(3),
    "emailVerifiedAt" TIMESTAMPTZ(3),
    "lastSeenAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_identities" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "provider" "AuthProvider" NOT NULL,
    "providerUserId" VARCHAR(255) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMPTZ(3),

    CONSTRAINT "auth_identities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "refreshTokenHash" TEXT NOT NULL,
    "userAgent" TEXT,
    "ipAddress" INET,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_challenges" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "destination" VARCHAR(255) NOT NULL,
    "purpose" "OtpPurpose" NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" SMALLINT NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "consumedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_tokens" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "platform" "DevicePlatform" NOT NULL,
    "provider" "PushProvider" NOT NULL DEFAULT 'FCM',
    "appVersion" VARCHAR(30),
    "lastSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_locations" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "label" VARCHAR(60) NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "location" geography(Point, 4326),
    "address" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "saved_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zones" (
    "id" UUID NOT NULL,
    "parentId" UUID,
    "level" "ZoneLevel" NOT NULL,
    "type" "ZoneType" NOT NULL,
    "code" VARCHAR(12) NOT NULL,
    "nameKm" VARCHAR(120) NOT NULL,
    "nameEn" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(160) NOT NULL,
    "centerLat" DOUBLE PRECISION,
    "centerLng" DOUBLE PRECISION,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "merchant_accounts" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "businessName" VARCHAR(180) NOT NULL,
    "businessNameKm" VARCHAR(180),
    "slug" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "logoUrl" TEXT,
    "contactPhone" VARCHAR(20),
    "contactEmail" CITEXT,
    "registrationNumber" VARCHAR(60),
    "taxId" VARCHAR(60),
    "status" "MerchantStatus" NOT NULL DEFAULT 'PENDING',
    "verificationTier" "VerificationTier" NOT NULL DEFAULT 'UNVERIFIED',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "merchant_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "merchant_staff" (
    "id" UUID NOT NULL,
    "merchantId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "invitedById" UUID,
    "role" "StaffRole" NOT NULL DEFAULT 'STAFF',
    "permissions" "StaffPermission"[] DEFAULT ARRAY[]::"StaffPermission"[],
    "allBranches" BOOLEAN NOT NULL DEFAULT false,
    "status" "StaffStatus" NOT NULL DEFAULT 'INVITED',
    "joinedAt" TIMESTAMPTZ(3),
    "revokedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "merchant_staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "merchant_staff_branches" (
    "staffId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "merchantId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "merchant_staff_branches_pkey" PRIMARY KEY ("staffId","branchId")
);

-- CreateTable
CREATE TABLE "shop_branches" (
    "id" UUID NOT NULL,
    "merchantId" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "nameKm" VARCHAR(180),
    "slug" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "phone" VARCHAR(20),
    "telegramHandle" VARCHAR(32),
    "provinceId" UUID NOT NULL,
    "districtId" UUID NOT NULL,
    "communeId" UUID,
    "addressLine" TEXT NOT NULL,
    "addressLineKm" TEXT,
    "landmarkNotes" TEXT,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "location" geography(Point, 4326),
    "deliveryEnabled" BOOLEAN NOT NULL DEFAULT false,
    "pickupEnabled" BOOLEAN NOT NULL DEFAULT true,
    "deliveryRadiusM" INTEGER,
    "deliveryFeeUsd" DECIMAL(10,2),
    "deliveryFeeKhr" INTEGER,
    "status" "BranchStatus" NOT NULL DEFAULT 'DRAFT',
    "verificationTier" "VerificationTier" NOT NULL DEFAULT 'UNVERIFIED',
    "ratingAvg" DECIMAL(3,2) NOT NULL DEFAULT 0,
    "ratingCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "shop_branches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branch_hours" (
    "id" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "dayOfWeek" SMALLINT NOT NULL,
    "openMinute" SMALLINT NOT NULL,
    "closeMinute" SMALLINT NOT NULL,

    CONSTRAINT "branch_hours_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branch_special_hours" (
    "id" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "isClosed" BOOLEAN NOT NULL DEFAULT true,
    "openMinute" SMALLINT,
    "closeMinute" SMALLINT,
    "note" VARCHAR(160),

    CONSTRAINT "branch_special_hours_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_assets" (
    "id" UUID NOT NULL,
    "uploadedById" UUID,
    "type" "MediaType" NOT NULL DEFAULT 'IMAGE',
    "visibility" "MediaVisibility" NOT NULL DEFAULT 'PUBLIC',
    "storageKey" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "mimeType" VARCHAR(100) NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "checksum" VARCHAR(64),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branch_media" (
    "branchId" UUID NOT NULL,
    "mediaId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isCover" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "branch_media_pkey" PRIMARY KEY ("branchId","mediaId")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "parentId" UUID,
    "nameEn" VARCHAR(120) NOT NULL,
    "nameKm" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(160) NOT NULL,
    "path" TEXT NOT NULL,
    "depth" SMALLINT NOT NULL DEFAULT 0,
    "iconUrl" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "requiresAuthenticityCheck" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "category_attributes" (
    "id" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "key" VARCHAR(60) NOT NULL,
    "labelEn" VARCHAR(120) NOT NULL,
    "labelKm" VARCHAR(120),
    "dataType" "AttributeType" NOT NULL,
    "unit" VARCHAR(20),
    "options" JSONB,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "isFilterable" BOOLEAN NOT NULL DEFAULT false,
    "isComparable" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "category_attributes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "brands" (
    "id" UUID NOT NULL,
    "name" CITEXT NOT NULL,
    "slug" VARCHAR(160) NOT NULL,
    "logoUrl" TEXT,
    "originCountry" CHAR(2),
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "brands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "brandId" UUID,
    "createdById" UUID,
    "mergedIntoId" UUID,
    "nameEn" VARCHAR(255) NOT NULL,
    "nameKm" VARCHAR(255),
    "slug" VARCHAR(280) NOT NULL,
    "description" TEXT,
    "barcode" VARCHAR(14),
    "barcodeType" "BarcodeType",
    "sizeLabel" VARCHAR(60),
    "specs" JSONB NOT NULL DEFAULT '{}',
    "attributes" JSONB NOT NULL DEFAULT '{}',
    "authenticityRisk" "AuthenticityRisk" NOT NULL DEFAULT 'NONE',
    "status" "ProductStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_media" (
    "productId" UUID NOT NULL,
    "mediaId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "altText" VARCHAR(200),

    CONSTRAINT "product_media_pkey" PRIMARY KEY ("productId","mediaId")
);

-- CreateTable
CREATE TABLE "exchange_rates" (
    "id" UUID NOT NULL,
    "khrPerUsd" DECIMAL(10,2) NOT NULL,
    "source" VARCHAR(40) NOT NULL,
    "effectiveFrom" TIMESTAMPTZ(3) NOT NULL,
    "createdById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exchange_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branch_listings" (
    "id" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "merchantId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "exchangeRateId" UUID NOT NULL,
    "merchantSku" VARCHAR(80),
    "originalCurrency" "Currency" NOT NULL,
    "priceUsd" DECIMAL(10,2) NOT NULL,
    "priceKhr" INTEGER NOT NULL,
    "priceSource" "PriceSource" NOT NULL DEFAULT 'MERCHANT',
    "priceUpdatedById" UUID,
    "priceUpdatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "stockStatus" "StockStatus" NOT NULL DEFAULT 'UNKNOWN',
    "stockQuantity" INTEGER,
    "stockUpdatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "batchCode" VARCHAR(60),
    "expiryDate" DATE,
    "batchNotes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "verifiedVotes" INTEGER NOT NULL DEFAULT 0,
    "disputedVotes" INTEGER NOT NULL DEFAULT 0,
    "lastVerifiedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "branch_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_snapshots" (
    "id" UUID NOT NULL,
    "listingId" UUID NOT NULL,
    "exchangeRateId" UUID NOT NULL,
    "changedById" UUID,
    "originalCurrency" "Currency" NOT NULL,
    "priceUsd" DECIMAL(10,2) NOT NULL,
    "priceKhr" INTEGER NOT NULL,
    "previousPriceUsd" DECIMAL(10,2),
    "previousPriceKhr" INTEGER,
    "source" "PriceSource" NOT NULL,
    "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotions" (
    "id" UUID NOT NULL,
    "merchantId" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "titleKm" VARCHAR(180),
    "description" TEXT,
    "bannerUrl" TEXT,
    "type" "PromotionType" NOT NULL,
    "status" "PromotionStatus" NOT NULL DEFAULT 'DRAFT',
    "percentOff" DECIMAL(5,2),
    "amountOffUsd" DECIMAL(10,2),
    "amountOffKhr" INTEGER,
    "bundlePriceUsd" DECIMAL(10,2),
    "bundlePriceKhr" INTEGER,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "promotions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotion_items" (
    "id" UUID NOT NULL,
    "promotionId" UUID NOT NULL,
    "listingId" UUID NOT NULL,
    "merchantId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "freeQuantity" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "promotion_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_alerts" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "listingId" UUID,
    "savedLocationId" UUID,
    "maxDistanceM" INTEGER,
    "type" "AlertType" NOT NULL,
    "status" "AlertStatus" NOT NULL DEFAULT 'ACTIVE',
    "targetCurrency" "Currency",
    "targetPriceUsd" DECIMAL(10,2),
    "targetPriceKhr" INTEGER,
    "baselineUsd" DECIMAL(10,2),
    "lastTriggeredAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stock_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" TEXT NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "dedupeKey" VARCHAR(200),
    "sentAt" TIMESTAMPTZ(3),
    "readAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_votes" (
    "id" UUID NOT NULL,
    "listingId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "PriceVoteType" NOT NULL,
    "status" "VoteStatus" NOT NULL DEFAULT 'PENDING',
    "priceVersionAt" TIMESTAMPTZ(3) NOT NULL,
    "seenPriceUsd" DECIMAL(10,2),
    "seenPriceKhr" INTEGER,
    "imageUrl" TEXT,
    "note" VARCHAR(500),
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "moderatedById" UUID,
    "moderatedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_votes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "productId" UUID,
    "rating" SMALLINT NOT NULL,
    "title" VARCHAR(160),
    "body" TEXT,
    "authenticityBadge" "AuthenticityBadge" NOT NULL DEFAULT 'NONE',
    "status" "ReviewStatus" NOT NULL DEFAULT 'PUBLISHED',
    "merchantReply" TEXT,
    "merchantReplyById" UUID,
    "merchantRepliedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_media" (
    "reviewId" UUID NOT NULL,
    "mediaId" UUID NOT NULL,
    "isReceipt" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "review_media_pkey" PRIMARY KEY ("reviewId","mediaId")
);

-- CreateTable
CREATE TABLE "verification_requests" (
    "id" UUID NOT NULL,
    "type" "VerificationType" NOT NULL,
    "status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "submittedById" UUID NOT NULL,
    "reviewerId" UUID,
    "merchantId" UUID NOT NULL,
    "branchId" UUID,
    "productId" UUID,
    "listingId" UUID,
    "submitterNote" TEXT,
    "reviewNote" TEXT,
    "reviewedAt" TIMESTAMPTZ(3),
    "expiresAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "verification_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_documents" (
    "id" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "mediaId" UUID NOT NULL,
    "type" "DocumentType" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "moderation_reports" (
    "id" UUID NOT NULL,
    "reporterId" UUID,
    "assigneeId" UUID,
    "targetType" "ReportTargetType" NOT NULL,
    "reportedUserId" UUID,
    "branchId" UUID,
    "productId" UUID,
    "listingId" UUID,
    "reviewId" UUID,
    "messageId" UUID,
    "reason" "ReportReason" NOT NULL,
    "details" TEXT,
    "evidenceUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "targetSnapshot" JSONB,
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "priority" "Priority" NOT NULL DEFAULT 'NORMAL',
    "resolutionNote" TEXT,
    "resolvedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "moderation_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actorId" UUID,
    "action" VARCHAR(80) NOT NULL,
    "entityType" VARCHAR(60) NOT NULL,
    "entityId" UUID NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "ipAddress" INET,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_rooms" (
    "id" UUID NOT NULL,
    "buyerId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "buyerUnreadCount" INTEGER NOT NULL DEFAULT 0,
    "merchantUnreadCount" INTEGER NOT NULL DEFAULT 0,
    "buyerLastReadAt" TIMESTAMPTZ(3),
    "merchantLastReadAt" TIMESTAMPTZ(3),
    "buyerMuted" BOOLEAN NOT NULL DEFAULT false,
    "merchantMuted" BOOLEAN NOT NULL DEFAULT false,
    "buyerBlocked" BOOLEAN NOT NULL DEFAULT false,
    "merchantBlocked" BOOLEAN NOT NULL DEFAULT false,
    "lastMessagePreview" VARCHAR(200),
    "lastMessageType" "MessageType",
    "lastMessageSide" "SenderSide",
    "lastMessageAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "chat_rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" UUID NOT NULL,
    "roomId" UUID NOT NULL,
    "senderId" UUID,
    "senderSide" "SenderSide" NOT NULL,
    "type" "MessageType" NOT NULL DEFAULT 'TEXT',
    "body" TEXT,
    "listingId" UUID,
    "listingSnapshot" JSONB,
    "replyToId" UUID,
    "clientMessageId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deliveredAt" TIMESTAMPTZ(3),
    "readAt" TIMESTAMPTZ(3),
    "editedAt" TIMESTAMPTZ(3),
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_attachments" (
    "messageId" UUID NOT NULL,
    "mediaId" UUID NOT NULL,
    "kind" "AttachmentKind" NOT NULL DEFAULT 'IMAGE',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "message_attachments_pkey" PRIMARY KEY ("messageId","mediaId")
);

-- CreateTable
CREATE TABLE "message_reactions" (
    "messageId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "emoji" VARCHAR(16) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_reactions_pkey" PRIMARY KEY ("messageId","userId","emoji")
);

-- CreateTable
CREATE TABLE "search_logs" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "sessionId" VARCHAR(64) NOT NULL,
    "queryText" VARCHAR(300) NOT NULL,
    "normalizedQuery" VARCHAR(300) NOT NULL,
    "categoryId" UUID,
    "zoneId" UUID,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "radiusM" INTEGER,
    "filters" JSONB,
    "resultCount" INTEGER NOT NULL,
    "platform" "DevicePlatform",
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listing_views" (
    "id" UUID NOT NULL,
    "listingId" UUID NOT NULL,
    "userId" UUID,
    "sessionId" VARCHAR(64) NOT NULL,
    "searchLogId" UUID,
    "source" "ViewSource" NOT NULL DEFAULT 'DIRECT',
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "listing_views_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listing_daily_stats" (
    "listingId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "uniqueViewers" INTEGER NOT NULL DEFAULT 0,
    "chatShares" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "listing_daily_stats_pkey" PRIMARY KEY ("listingId","date")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_role_status_idx" ON "users"("role", "status");

-- CreateIndex
CREATE INDEX "users_createdAt_idx" ON "users"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "auth_identities_provider_providerUserId_key" ON "auth_identities"("provider", "providerUserId");

-- CreateIndex
CREATE UNIQUE INDEX "auth_identities_userId_provider_key" ON "auth_identities"("userId", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_refreshTokenHash_key" ON "sessions"("refreshTokenHash");

-- CreateIndex
CREATE INDEX "sessions_userId_revokedAt_idx" ON "sessions"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "sessions_expiresAt_idx" ON "sessions"("expiresAt");

-- CreateIndex
CREATE INDEX "otp_challenges_destination_purpose_createdAt_idx" ON "otp_challenges"("destination", "purpose", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "otp_challenges_expiresAt_idx" ON "otp_challenges"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "device_tokens_token_key" ON "device_tokens"("token");

-- CreateIndex
CREATE INDEX "device_tokens_userId_revokedAt_idx" ON "device_tokens"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "saved_locations_location_gist" ON "saved_locations" USING GIST ("location");

-- CreateIndex
CREATE UNIQUE INDEX "saved_locations_userId_label_key" ON "saved_locations"("userId", "label");

-- CreateIndex
CREATE UNIQUE INDEX "zones_code_key" ON "zones"("code");

-- CreateIndex
CREATE UNIQUE INDEX "zones_slug_key" ON "zones"("slug");

-- CreateIndex
CREATE INDEX "zones_parentId_idx" ON "zones"("parentId");

-- CreateIndex
CREATE INDEX "zones_level_isActive_idx" ON "zones"("level", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "merchant_accounts_slug_key" ON "merchant_accounts"("slug");

-- CreateIndex
CREATE INDEX "merchant_accounts_ownerId_idx" ON "merchant_accounts"("ownerId");

-- CreateIndex
CREATE INDEX "merchant_accounts_status_verificationTier_idx" ON "merchant_accounts"("status", "verificationTier");

-- CreateIndex
CREATE INDEX "merchant_staff_userId_status_idx" ON "merchant_staff"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "merchant_staff_merchantId_userId_key" ON "merchant_staff"("merchantId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "merchant_staff_id_merchantId_key" ON "merchant_staff"("id", "merchantId");

-- CreateIndex
CREATE INDEX "merchant_staff_branches_branchId_idx" ON "merchant_staff_branches"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "shop_branches_slug_key" ON "shop_branches"("slug");

-- CreateIndex
CREATE INDEX "shop_branches_location_gist" ON "shop_branches" USING GIST ("location");

-- CreateIndex
CREATE INDEX "shop_branches_merchantId_status_idx" ON "shop_branches"("merchantId", "status");

-- CreateIndex
CREATE INDEX "shop_branches_provinceId_districtId_communeId_status_idx" ON "shop_branches"("provinceId", "districtId", "communeId", "status");

-- CreateIndex
CREATE INDEX "shop_branches_districtId_status_idx" ON "shop_branches"("districtId", "status");

-- CreateIndex
CREATE INDEX "shop_branches_communeId_idx" ON "shop_branches"("communeId");

-- CreateIndex
CREATE INDEX "shop_branches_status_ratingAvg_idx" ON "shop_branches"("status", "ratingAvg" DESC);

-- CreateIndex
CREATE INDEX "shop_branches_name_idx" ON "shop_branches" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "shop_branches_id_merchantId_key" ON "shop_branches"("id", "merchantId");

-- CreateIndex
CREATE UNIQUE INDEX "branch_hours_branchId_dayOfWeek_openMinute_key" ON "branch_hours"("branchId", "dayOfWeek", "openMinute");

-- CreateIndex
CREATE UNIQUE INDEX "branch_special_hours_branchId_date_key" ON "branch_special_hours"("branchId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_storageKey_key" ON "media_assets"("storageKey");

-- CreateIndex
CREATE INDEX "media_assets_uploadedById_idx" ON "media_assets"("uploadedById");

-- CreateIndex
CREATE INDEX "media_assets_checksum_idx" ON "media_assets"("checksum");

-- CreateIndex
CREATE INDEX "branch_media_mediaId_idx" ON "branch_media"("mediaId");

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "categories_path_key" ON "categories"("path");

-- CreateIndex
CREATE INDEX "categories_parentId_sortOrder_idx" ON "categories"("parentId", "sortOrder");

-- CreateIndex
CREATE INDEX "categories_path_idx" ON "categories"("path" text_pattern_ops);

-- CreateIndex
CREATE UNIQUE INDEX "category_attributes_categoryId_key_key" ON "category_attributes"("categoryId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "brands_name_key" ON "brands"("name");

-- CreateIndex
CREATE UNIQUE INDEX "brands_slug_key" ON "brands"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "products_slug_key" ON "products"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "products_barcode_key" ON "products"("barcode");

-- CreateIndex
CREATE INDEX "products_categoryId_status_idx" ON "products"("categoryId", "status");

-- CreateIndex
CREATE INDEX "products_brandId_idx" ON "products"("brandId");

-- CreateIndex
CREATE INDEX "products_mergedIntoId_idx" ON "products"("mergedIntoId");

-- CreateIndex
CREATE INDEX "products_authenticityRisk_status_idx" ON "products"("authenticityRisk", "status");

-- CreateIndex
CREATE INDEX "products_nameEn_idx" ON "products" USING GIN ("nameEn" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "products_nameKm_idx" ON "products" USING GIN ("nameKm" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "products_attributes_idx" ON "products" USING GIN ("attributes" jsonb_path_ops);

-- CreateIndex
CREATE INDEX "product_media_productId_sortOrder_idx" ON "product_media"("productId", "sortOrder");

-- CreateIndex
CREATE INDEX "product_media_mediaId_idx" ON "product_media"("mediaId");

-- CreateIndex
CREATE INDEX "exchange_rates_effectiveFrom_idx" ON "exchange_rates"("effectiveFrom" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "exchange_rates_source_effectiveFrom_key" ON "exchange_rates"("source", "effectiveFrom");

-- CreateIndex
CREATE INDEX "branch_listings_productId_isActive_stockStatus_priceUsd_idx" ON "branch_listings"("productId", "isActive", "stockStatus", "priceUsd");

-- CreateIndex
CREATE INDEX "branch_listings_branchId_isActive_idx" ON "branch_listings"("branchId", "isActive");

-- CreateIndex
CREATE INDEX "branch_listings_merchantId_idx" ON "branch_listings"("merchantId");

-- CreateIndex
CREATE INDEX "branch_listings_priceUpdatedAt_idx" ON "branch_listings"("priceUpdatedAt" DESC);

-- CreateIndex
CREATE INDEX "branch_listings_expiryDate_idx" ON "branch_listings"("expiryDate");

-- CreateIndex
CREATE UNIQUE INDEX "branch_listings_branchId_productId_key" ON "branch_listings"("branchId", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "branch_listings_id_merchantId_key" ON "branch_listings"("id", "merchantId");

-- CreateIndex
CREATE INDEX "price_snapshots_listingId_recordedAt_idx" ON "price_snapshots"("listingId", "recordedAt" DESC);

-- CreateIndex
CREATE INDEX "price_snapshots_recordedAt_idx" ON "price_snapshots" USING BRIN ("recordedAt");

-- CreateIndex
CREATE INDEX "promotions_merchantId_status_idx" ON "promotions"("merchantId", "status");

-- CreateIndex
CREATE INDEX "promotions_status_startsAt_endsAt_idx" ON "promotions"("status", "startsAt", "endsAt");

-- CreateIndex
CREATE UNIQUE INDEX "promotions_id_merchantId_key" ON "promotions"("id", "merchantId");

-- CreateIndex
CREATE INDEX "promotion_items_listingId_idx" ON "promotion_items"("listingId");

-- CreateIndex
CREATE UNIQUE INDEX "promotion_items_promotionId_listingId_key" ON "promotion_items"("promotionId", "listingId");

-- CreateIndex
CREATE INDEX "stock_alerts_productId_status_type_idx" ON "stock_alerts"("productId", "status", "type");

-- CreateIndex
CREATE INDEX "stock_alerts_listingId_status_type_idx" ON "stock_alerts"("listingId", "status", "type");

-- CreateIndex
CREATE INDEX "stock_alerts_savedLocationId_idx" ON "stock_alerts"("savedLocationId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_alerts_userId_productId_listingId_type_key" ON "stock_alerts"("userId", "productId", "listingId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_dedupeKey_key" ON "notifications"("dedupeKey");

-- CreateIndex
CREATE INDEX "notifications_userId_createdAt_idx" ON "notifications"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "notifications_userId_readAt_idx" ON "notifications"("userId", "readAt");

-- CreateIndex
CREATE INDEX "notifications_sentAt_createdAt_idx" ON "notifications"("sentAt", "createdAt");

-- CreateIndex
CREATE INDEX "price_votes_listingId_type_createdAt_idx" ON "price_votes"("listingId", "type", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "price_votes_userId_createdAt_idx" ON "price_votes"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "price_votes_status_createdAt_idx" ON "price_votes"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "price_votes_listingId_userId_priceVersionAt_key" ON "price_votes"("listingId", "userId", "priceVersionAt");

-- CreateIndex
CREATE INDEX "reviews_branchId_status_createdAt_idx" ON "reviews"("branchId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "reviews_productId_status_idx" ON "reviews"("productId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_authorId_branchId_productId_key" ON "reviews"("authorId", "branchId", "productId");

-- CreateIndex
CREATE INDEX "review_media_mediaId_idx" ON "review_media"("mediaId");

-- CreateIndex
CREATE INDEX "verification_requests_status_type_createdAt_idx" ON "verification_requests"("status", "type", "createdAt");

-- CreateIndex
CREATE INDEX "verification_requests_merchantId_type_idx" ON "verification_requests"("merchantId", "type");

-- CreateIndex
CREATE INDEX "verification_requests_branchId_idx" ON "verification_requests"("branchId");

-- CreateIndex
CREATE INDEX "verification_requests_productId_idx" ON "verification_requests"("productId");

-- CreateIndex
CREATE INDEX "verification_requests_listingId_idx" ON "verification_requests"("listingId");

-- CreateIndex
CREATE INDEX "verification_documents_mediaId_idx" ON "verification_documents"("mediaId");

-- CreateIndex
CREATE UNIQUE INDEX "verification_documents_requestId_mediaId_key" ON "verification_documents"("requestId", "mediaId");

-- CreateIndex
CREATE INDEX "moderation_reports_status_priority_createdAt_idx" ON "moderation_reports"("status", "priority", "createdAt");

-- CreateIndex
CREATE INDEX "moderation_reports_assigneeId_status_idx" ON "moderation_reports"("assigneeId", "status");

-- CreateIndex
CREATE INDEX "moderation_reports_reporterId_idx" ON "moderation_reports"("reporterId");

-- CreateIndex
CREATE INDEX "moderation_reports_reportedUserId_idx" ON "moderation_reports"("reportedUserId");

-- CreateIndex
CREATE INDEX "moderation_reports_branchId_idx" ON "moderation_reports"("branchId");

-- CreateIndex
CREATE INDEX "moderation_reports_productId_idx" ON "moderation_reports"("productId");

-- CreateIndex
CREATE INDEX "moderation_reports_listingId_idx" ON "moderation_reports"("listingId");

-- CreateIndex
CREATE INDEX "moderation_reports_reviewId_idx" ON "moderation_reports"("reviewId");

-- CreateIndex
CREATE INDEX "moderation_reports_messageId_idx" ON "moderation_reports"("messageId");

-- CreateIndex
CREATE INDEX "audit_logs_entityType_entityId_createdAt_idx" ON "audit_logs"("entityType", "entityId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_actorId_createdAt_idx" ON "audit_logs"("actorId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "chat_rooms_buyerId_lastMessageAt_idx" ON "chat_rooms"("buyerId", "lastMessageAt" DESC);

-- CreateIndex
CREATE INDEX "chat_rooms_branchId_lastMessageAt_idx" ON "chat_rooms"("branchId", "lastMessageAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "chat_rooms_buyerId_branchId_key" ON "chat_rooms"("buyerId", "branchId");

-- CreateIndex
CREATE INDEX "messages_roomId_createdAt_id_idx" ON "messages"("roomId", "createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "messages_senderId_idx" ON "messages"("senderId");

-- CreateIndex
CREATE INDEX "messages_listingId_idx" ON "messages"("listingId");

-- CreateIndex
CREATE INDEX "messages_replyToId_idx" ON "messages"("replyToId");

-- CreateIndex
CREATE UNIQUE INDEX "messages_roomId_clientMessageId_key" ON "messages"("roomId", "clientMessageId");

-- CreateIndex
CREATE INDEX "message_attachments_mediaId_idx" ON "message_attachments"("mediaId");

-- CreateIndex
CREATE INDEX "message_reactions_userId_idx" ON "message_reactions"("userId");

-- CreateIndex
CREATE INDEX "search_logs_createdAt_idx" ON "search_logs" USING BRIN ("createdAt");

-- CreateIndex
CREATE INDEX "search_logs_normalizedQuery_createdAt_idx" ON "search_logs"("normalizedQuery", "createdAt");

-- CreateIndex
CREATE INDEX "search_logs_categoryId_createdAt_idx" ON "search_logs"("categoryId", "createdAt");

-- CreateIndex
CREATE INDEX "search_logs_zoneId_createdAt_idx" ON "search_logs"("zoneId", "createdAt");

-- CreateIndex
CREATE INDEX "search_logs_userId_createdAt_idx" ON "search_logs"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "listing_views_listingId_createdAt_idx" ON "listing_views"("listingId", "createdAt");

-- CreateIndex
CREATE INDEX "listing_views_createdAt_idx" ON "listing_views" USING BRIN ("createdAt");

-- CreateIndex
CREATE INDEX "listing_views_userId_createdAt_idx" ON "listing_views"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "listing_views_searchLogId_idx" ON "listing_views"("searchLogId");

-- CreateIndex
CREATE INDEX "listing_daily_stats_date_views_idx" ON "listing_daily_stats"("date", "views" DESC);

-- AddForeignKey
ALTER TABLE "auth_identities" ADD CONSTRAINT "auth_identities_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "otp_challenges" ADD CONSTRAINT "otp_challenges_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_locations" ADD CONSTRAINT "saved_locations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zones" ADD CONSTRAINT "zones_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "merchant_accounts" ADD CONSTRAINT "merchant_accounts_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "merchant_staff" ADD CONSTRAINT "merchant_staff_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "merchant_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "merchant_staff" ADD CONSTRAINT "merchant_staff_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "merchant_staff" ADD CONSTRAINT "merchant_staff_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "merchant_staff_branches" ADD CONSTRAINT "merchant_staff_branches_staffId_merchantId_fkey" FOREIGN KEY ("staffId", "merchantId") REFERENCES "merchant_staff"("id", "merchantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "merchant_staff_branches" ADD CONSTRAINT "merchant_staff_branches_branchId_merchantId_fkey" FOREIGN KEY ("branchId", "merchantId") REFERENCES "shop_branches"("id", "merchantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_branches" ADD CONSTRAINT "shop_branches_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "merchant_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_branches" ADD CONSTRAINT "shop_branches_provinceId_fkey" FOREIGN KEY ("provinceId") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_branches" ADD CONSTRAINT "shop_branches_districtId_fkey" FOREIGN KEY ("districtId") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_branches" ADD CONSTRAINT "shop_branches_communeId_fkey" FOREIGN KEY ("communeId") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_hours" ADD CONSTRAINT "branch_hours_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "shop_branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_special_hours" ADD CONSTRAINT "branch_special_hours_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "shop_branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_media" ADD CONSTRAINT "branch_media_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "shop_branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_media" ADD CONSTRAINT "branch_media_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "media_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category_attributes" ADD CONSTRAINT "category_attributes_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_mergedIntoId_fkey" FOREIGN KEY ("mergedIntoId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_media" ADD CONSTRAINT "product_media_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_media" ADD CONSTRAINT "product_media_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "media_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange_rates" ADD CONSTRAINT "exchange_rates_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_listings" ADD CONSTRAINT "branch_listings_branchId_merchantId_fkey" FOREIGN KEY ("branchId", "merchantId") REFERENCES "shop_branches"("id", "merchantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_listings" ADD CONSTRAINT "branch_listings_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_listings" ADD CONSTRAINT "branch_listings_exchangeRateId_fkey" FOREIGN KEY ("exchangeRateId") REFERENCES "exchange_rates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_listings" ADD CONSTRAINT "branch_listings_priceUpdatedById_fkey" FOREIGN KEY ("priceUpdatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_snapshots" ADD CONSTRAINT "price_snapshots_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "branch_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_snapshots" ADD CONSTRAINT "price_snapshots_exchangeRateId_fkey" FOREIGN KEY ("exchangeRateId") REFERENCES "exchange_rates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_snapshots" ADD CONSTRAINT "price_snapshots_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "merchant_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_items" ADD CONSTRAINT "promotion_items_promotionId_merchantId_fkey" FOREIGN KEY ("promotionId", "merchantId") REFERENCES "promotions"("id", "merchantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_items" ADD CONSTRAINT "promotion_items_listingId_merchantId_fkey" FOREIGN KEY ("listingId", "merchantId") REFERENCES "branch_listings"("id", "merchantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_alerts" ADD CONSTRAINT "stock_alerts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_alerts" ADD CONSTRAINT "stock_alerts_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_alerts" ADD CONSTRAINT "stock_alerts_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "branch_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_alerts" ADD CONSTRAINT "stock_alerts_savedLocationId_fkey" FOREIGN KEY ("savedLocationId") REFERENCES "saved_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_votes" ADD CONSTRAINT "price_votes_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "branch_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_votes" ADD CONSTRAINT "price_votes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_votes" ADD CONSTRAINT "price_votes_moderatedById_fkey" FOREIGN KEY ("moderatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "shop_branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_merchantReplyById_fkey" FOREIGN KEY ("merchantReplyById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_media" ADD CONSTRAINT "review_media_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_media" ADD CONSTRAINT "review_media_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "media_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_requests" ADD CONSTRAINT "verification_requests_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_requests" ADD CONSTRAINT "verification_requests_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_requests" ADD CONSTRAINT "verification_requests_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "merchant_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_requests" ADD CONSTRAINT "verification_requests_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "shop_branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_requests" ADD CONSTRAINT "verification_requests_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_requests" ADD CONSTRAINT "verification_requests_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "branch_listings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_documents" ADD CONSTRAINT "verification_documents_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "verification_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_documents" ADD CONSTRAINT "verification_documents_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_reports" ADD CONSTRAINT "moderation_reports_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_reports" ADD CONSTRAINT "moderation_reports_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_reports" ADD CONSTRAINT "moderation_reports_reportedUserId_fkey" FOREIGN KEY ("reportedUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_reports" ADD CONSTRAINT "moderation_reports_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "shop_branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_reports" ADD CONSTRAINT "moderation_reports_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_reports" ADD CONSTRAINT "moderation_reports_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "branch_listings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_reports" ADD CONSTRAINT "moderation_reports_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "reviews"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_reports" ADD CONSTRAINT "moderation_reports_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_rooms" ADD CONSTRAINT "chat_rooms_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_rooms" ADD CONSTRAINT "chat_rooms_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "shop_branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "chat_rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "branch_listings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_replyToId_fkey" FOREIGN KEY ("replyToId") REFERENCES "messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_reactions" ADD CONSTRAINT "message_reactions_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_reactions" ADD CONSTRAINT "message_reactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_logs" ADD CONSTRAINT "search_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_logs" ADD CONSTRAINT "search_logs_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_logs" ADD CONSTRAINT "search_logs_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_views" ADD CONSTRAINT "listing_views_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "branch_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_views" ADD CONSTRAINT "listing_views_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_views" ADD CONSTRAINT "listing_views_searchLogId_fkey" FOREIGN KEY ("searchLogId") REFERENCES "search_logs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_daily_stats" ADD CONSTRAINT "listing_daily_stats_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "branch_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ===== PostGIS =====
-- 1. Extension
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. GiST spatial indexes (same names as in schema.prisma, so no duplicates)
CREATE INDEX IF NOT EXISTS shop_branches_location_gist
  ON shop_branches USING GIST (location);
CREATE INDEX IF NOT EXISTS saved_locations_location_gist
  ON saved_locations USING GIST (location);

-- 3. Keep "location" in sync with latitude/longitude (note: longitude first)
CREATE OR REPLACE FUNCTION sync_location() RETURNS trigger AS $$
BEGIN
  NEW.location := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER shop_branches_sync_location
  BEFORE INSERT OR UPDATE OF latitude, longitude, location ON shop_branches
  FOR EACH ROW EXECUTE FUNCTION sync_location();
CREATE OR REPLACE TRIGGER saved_locations_sync_location
  BEFORE INSERT OR UPDATE OF latitude, longitude, location ON saved_locations
  FOR EACH ROW EXECUTE FUNCTION sync_location();

-- Rules that Prisma 6 cannot express in schema.prisma.

-- ───────────── CHECK constraints ─────────────
ALTER TABLE users ADD CONSTRAINT users_phone_e164
  CHECK (phone ~ '^\+[1-9][0-9]{6,14}$');
ALTER TABLE shop_branches
  ADD CONSTRAINT shop_branches_coords
    CHECK (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180),
  ADD CONSTRAINT shop_branches_rating
    CHECK ("ratingAvg" BETWEEN 0 AND 5 AND "ratingCount" >= 0),
  ADD CONSTRAINT shop_branches_delivery
    CHECK ("deliveryRadiusM" >= 0 AND "deliveryFeeUsd" >= 0 AND "deliveryFeeKhr" >= 0);
ALTER TABLE saved_locations ADD CONSTRAINT saved_locations_coords
  CHECK (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180);
ALTER TABLE zones ADD CONSTRAINT zones_root_is_province
  CHECK ((level = 'PROVINCE') = ("parentId" IS NULL));
ALTER TABLE branch_hours ADD CONSTRAINT branch_hours_range
  CHECK ("dayOfWeek" BETWEEN 1 AND 7
     AND "openMinute" BETWEEN 0 AND 1439
     AND "closeMinute" BETWEEN 0 AND 1440);
ALTER TABLE branch_special_hours ADD CONSTRAINT branch_special_hours_range
  CHECK ("isClosed" OR ("openMinute" IS NOT NULL AND "closeMinute" IS NOT NULL
     AND "openMinute" BETWEEN 0 AND 1439 AND "closeMinute" BETWEEN 0 AND 1440));
ALTER TABLE products ADD CONSTRAINT products_barcode_digits
  CHECK (barcode ~ '^[0-9]{8,14}$');
ALTER TABLE exchange_rates ADD CONSTRAINT exchange_rates_positive
  CHECK ("khrPerUsd" > 0);
ALTER TABLE branch_listings
  ADD CONSTRAINT branch_listings_price CHECK ("priceUsd" > 0 AND "priceKhr" > 0),
  ADD CONSTRAINT branch_listings_stock CHECK ("stockQuantity" >= 0),
  ADD CONSTRAINT branch_listings_votes CHECK ("verifiedVotes" >= 0 AND "disputedVotes" >= 0);
ALTER TABLE promotions
  ADD CONSTRAINT promotions_window CHECK ("endsAt" > "startsAt"),
  ADD CONSTRAINT promotions_value CHECK (
    CASE type
      WHEN 'PERCENTAGE' THEN "percentOff" IS NOT NULL AND "percentOff" > 0 AND "percentOff" <= 100
      WHEN 'FIXED_USD'  THEN "amountOffUsd" IS NOT NULL AND "amountOffUsd" > 0
      WHEN 'FIXED_KHR'  THEN "amountOffKhr" IS NOT NULL AND "amountOffKhr" > 0
      ELSE COALESCE("bundlePriceUsd", 0) >= 0 AND COALESCE("bundlePriceKhr", 0) >= 0
    END);
ALTER TABLE promotion_items ADD CONSTRAINT promotion_items_qty
  CHECK (quantity >= 1 AND "freeQuantity" >= 0);
ALTER TABLE stock_alerts ADD CONSTRAINT stock_alerts_target CHECK (
  type <> 'TARGET_PRICE'
  OR ("targetCurrency" IS NOT NULL AND
      CASE "targetCurrency"
        WHEN 'USD' THEN "targetPriceUsd" IS NOT NULL AND "targetPriceUsd" > 0
        ELSE "targetPriceKhr" IS NOT NULL AND "targetPriceKhr" > 0
      END));
ALTER TABLE reviews ADD CONSTRAINT reviews_rating CHECK (rating BETWEEN 1 AND 5);
ALTER TABLE moderation_reports ADD CONSTRAINT moderation_reports_one_target CHECK (
  num_nonnulls("reportedUserId", "branchId", "productId",
               "listingId", "reviewId", "messageId") <= 1);
ALTER TABLE chat_rooms ADD CONSTRAINT chat_rooms_unread
  CHECK ("buyerUnreadCount" >= 0 AND "merchantUnreadCount" >= 0);

-- ───────────── Partial unique indexes ─────────────
-- NULLs are distinct in @@unique, so cover the NULL cases here.
CREATE UNIQUE INDEX reviews_one_shop_review
  ON reviews ("authorId", "branchId") WHERE "productId" IS NULL;
CREATE UNIQUE INDEX stock_alerts_one_product_wide
  ON stock_alerts ("userId", "productId", type) WHERE "listingId" IS NULL;
CREATE UNIQUE INDEX saved_locations_one_default
  ON saved_locations ("userId") WHERE "isDefault";
CREATE UNIQUE INDEX product_media_one_primary
  ON product_media ("productId") WHERE "isPrimary";
CREATE UNIQUE INDEX branch_media_one_cover
  ON branch_media ("branchId") WHERE "isCover";

-- ───────────── Price freshness and history ─────────────
-- A change to the merchant's own price (not an FX re-calculation) refreshes
-- priceUpdatedAt and clears the crowd votes.
CREATE OR REPLACE FUNCTION listing_price_freshness() RETURNS trigger AS $$
BEGIN
  IF NEW."originalCurrency" <> OLD."originalCurrency"
     OR (NEW."originalCurrency" = 'USD' AND NEW."priceUsd" <> OLD."priceUsd")
     OR (NEW."originalCurrency" = 'KHR' AND NEW."priceKhr" <> OLD."priceKhr") THEN
    IF NEW."priceUpdatedAt" = OLD."priceUpdatedAt" THEN
      NEW."priceUpdatedAt" := now();
    END IF;
    NEW."verifiedVotes"  := 0;
    NEW."disputedVotes"  := 0;
    NEW."lastVerifiedAt" := NULL;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER branch_listings_price_freshness
  BEFORE UPDATE ON branch_listings
  FOR EACH ROW EXECUTE FUNCTION listing_price_freshness();

CREATE OR REPLACE FUNCTION listing_price_snapshot() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW."priceUsd" = OLD."priceUsd"
     AND NEW."priceKhr" = OLD."priceKhr"
     AND NEW."originalCurrency" = OLD."originalCurrency" THEN
    RETURN NULL;
  END IF;
  INSERT INTO price_snapshots (
    id, "listingId", "exchangeRateId", "changedById", "originalCurrency",
    "priceUsd", "priceKhr", "previousPriceUsd", "previousPriceKhr", source, "recordedAt")
  VALUES (
    gen_random_uuid(), NEW.id, NEW."exchangeRateId", NEW."priceUpdatedById", NEW."originalCurrency",
    NEW."priceUsd", NEW."priceKhr",
    CASE WHEN TG_OP = 'UPDATE' THEN OLD."priceUsd" END,
    CASE WHEN TG_OP = 'UPDATE' THEN OLD."priceKhr" END,
    NEW."priceSource", clock_timestamp());
  RETURN NULL;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER branch_listings_price_snapshot
  AFTER INSERT OR UPDATE ON branch_listings
  FOR EACH ROW EXECUTE FUNCTION listing_price_snapshot();

-- ───────────── Branch rating aggregate ─────────────
CREATE OR REPLACE FUNCTION refresh_branch_rating(target uuid) RETURNS void AS $$
BEGIN
  -- Serialise concurrent reviews without blocking foreign-key checks.
  PERFORM 1 FROM shop_branches WHERE id = target FOR NO KEY UPDATE;
  UPDATE shop_branches SET ("ratingAvg", "ratingCount") = (
    SELECT COALESCE(ROUND(AVG(rating), 2), 0), COUNT(*)::int
    FROM reviews WHERE "branchId" = target AND status = 'PUBLISHED')
  WHERE id = target;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION reviews_rating_changed() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM refresh_branch_rating(OLD."branchId"); END IF;
  IF TG_OP <> 'DELETE' THEN PERFORM refresh_branch_rating(NEW."branchId"); END IF;
  RETURN NULL;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER reviews_rating
  AFTER INSERT OR DELETE OR UPDATE OF rating, status, "branchId" ON reviews
  FOR EACH ROW EXECUTE FUNCTION reviews_rating_changed();

-- ───────────── Cross-row consistency ─────────────
CREATE OR REPLACE FUNCTION check_branch_zones() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM zones d JOIN zones p ON p.id = d."parentId"
    WHERE d.id = NEW."districtId" AND d.level = 'DISTRICT'
      AND p.id = NEW."provinceId" AND p.level = 'PROVINCE') THEN
    RAISE EXCEPTION 'district does not belong to province' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."communeId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM zones WHERE id = NEW."communeId" AND level = 'COMMUNE'
      AND "parentId" = NEW."districtId") THEN
    RAISE EXCEPTION 'commune does not belong to district' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER shop_branches_zones
  BEFORE INSERT OR UPDATE OF "provinceId", "districtId", "communeId" ON shop_branches
  FOR EACH ROW EXECUTE FUNCTION check_branch_zones();

CREATE OR REPLACE FUNCTION check_reply_room() RETURNS trigger AS $$
BEGIN
  IF NEW."replyToId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM messages WHERE id = NEW."replyToId" AND "roomId" = NEW."roomId") THEN
    RAISE EXCEPTION 'reply must target a message in the same room' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER messages_reply_room
  BEFORE INSERT OR UPDATE OF "replyToId", "roomId" ON messages
  FOR EACH ROW EXECUTE FUNCTION check_reply_room();

CREATE OR REPLACE FUNCTION check_alert_listing() RETURNS trigger AS $$
BEGIN
  IF NEW."listingId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM branch_listings WHERE id = NEW."listingId" AND "productId" = NEW."productId") THEN
    RAISE EXCEPTION 'listing is for a different product' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER stock_alerts_listing
  BEFORE INSERT OR UPDATE OF "listingId", "productId" ON stock_alerts
  FOR EACH ROW EXECUTE FUNCTION check_alert_listing();
