-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "scope" TEXT,
    "expires" TIMESTAMP(3),
    "accessToken" TEXT NOT NULL,
    "userId" BIGINT,
    "firstName" TEXT,
    "lastName" TEXT,
    "email" TEXT,
    "accountOwner" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT,
    "collaborator" BOOLEAN DEFAULT false,
    "emailVerified" BOOLEAN DEFAULT false,
    "refreshToken" TEXT,
    "refreshTokenExpires" TIMESTAMP(3),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstalledSection" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "sectionName" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "installedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "InstalledSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedSection" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "sectionName" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "savedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SectionPurchase" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "chargeId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "purchasedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SectionPurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopSubscription" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "plan" TEXT NOT NULL DEFAULT 'free',
    "chargeId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuantityBundle" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productTitle" TEXT NOT NULL,
    "productImage" TEXT,
    "tiers" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuantityBundle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InstalledSection_shop_idx" ON "InstalledSection"("shop");

-- CreateIndex
CREATE UNIQUE INDEX "InstalledSection_shop_sectionId_key" ON "InstalledSection"("shop", "sectionId");

-- CreateIndex
CREATE INDEX "SavedSection_shop_idx" ON "SavedSection"("shop");

-- CreateIndex
CREATE UNIQUE INDEX "SavedSection_shop_sectionId_key" ON "SavedSection"("shop", "sectionId");

-- CreateIndex
CREATE INDEX "SectionPurchase_shop_idx" ON "SectionPurchase"("shop");

-- CreateIndex
CREATE UNIQUE INDEX "SectionPurchase_shop_sectionId_key" ON "SectionPurchase"("shop", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "ShopSubscription_shop_key" ON "ShopSubscription"("shop");

-- CreateIndex
CREATE INDEX "ShopSubscription_shop_idx" ON "ShopSubscription"("shop");

-- CreateIndex
CREATE INDEX "QuantityBundle_shop_idx" ON "QuantityBundle"("shop");
