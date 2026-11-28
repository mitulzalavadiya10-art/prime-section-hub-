-- CreateTable
CREATE TABLE "SectionIdea" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "votes" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'open',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SectionIdea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SectionVote" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "ideaId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SectionVote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreShowcase" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "storeUrl" TEXT NOT NULL,
    "description" TEXT,
    "stat" TEXT,
    "isApproved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoreShowcase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomSectionRequest" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "budget" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomSectionRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SectionVote_shop_ideaId_key" ON "SectionVote"("shop", "ideaId");

-- AddForeignKey
ALTER TABLE "SectionVote" ADD CONSTRAINT "SectionVote_ideaId_fkey" FOREIGN KEY ("ideaId") REFERENCES "SectionIdea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
