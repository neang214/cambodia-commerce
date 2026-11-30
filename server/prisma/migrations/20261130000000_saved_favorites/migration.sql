-- CreateTable
CREATE TABLE "saved_products" (
    "userId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_products_pkey" PRIMARY KEY ("userId","productId")
);

-- CreateTable
CREATE TABLE "saved_branches" (
    "userId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_branches_pkey" PRIMARY KEY ("userId","branchId")
);

-- CreateIndex
CREATE INDEX "saved_products_userId_createdAt_idx" ON "saved_products"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "saved_branches_userId_createdAt_idx" ON "saved_branches"("userId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "saved_products" ADD CONSTRAINT "saved_products_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_products" ADD CONSTRAINT "saved_products_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_branches" ADD CONSTRAINT "saved_branches_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_branches" ADD CONSTRAINT "saved_branches_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "shop_branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
