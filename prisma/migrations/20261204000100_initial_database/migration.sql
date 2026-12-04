-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(30) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `User_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Campaign` (
    `id` VARCHAR(30) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `shortCode` CHAR(6) COLLATE utf8mb4_bin NOT NULL,
    `ownerId` VARCHAR(30) NOT NULL,
    `organizerName` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `recipient` VARCHAR(191) NOT NULL,
    `body` LONGTEXT NOT NULL,
    `coverImageKey` VARCHAR(512) NULL,
    `coverImageAlt` VARCHAR(255) NULL,
    `status` ENUM('draft', 'published', 'closed') NOT NULL DEFAULT 'draft',
    `visibility` ENUM('public', 'hidden') NOT NULL DEFAULT 'public',
    `confirmedSignatureCount` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `locationAddress` VARCHAR(512) NULL,
    `locationPlaceId` VARCHAR(255) NULL,
    `locationLatitude` DOUBLE NULL,
    `locationLongitude` DOUBLE NULL,
    `facebookGroupUrl` TEXT NULL,
    `facebookPageUrl` TEXT NULL,
    `instagramUrl` TEXT NULL,
    `telegramGroupUrl` TEXT NULL,
    `whatsappGroupUrl` TEXT NULL,
    `signalGroupUrl` TEXT NULL,
    `websiteUrl` TEXT NULL,
    `swishPhoneNumber` VARCHAR(20) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `publishedAt` DATETIME(3) NULL,
    `closedAt` DATETIME(3) NULL,

    UNIQUE INDEX `Campaign_slug_key`(`slug`),
    UNIQUE INDEX `Campaign_shortCode_key`(`shortCode`),
    INDEX `Campaign_visibility_status_publishedAt_idx`(`visibility`, `status`, `publishedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Signature` (
    `id` VARCHAR(30) NOT NULL,
    `campaignId` VARCHAR(30) NOT NULL,
    `firstName` VARCHAR(100) NOT NULL,
    `lastName` VARCHAR(100) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `postalCode` VARCHAR(20) NOT NULL,
    `countryCode` CHAR(2) NULL,
    `comment` TEXT NULL,
    `emailUpdatesOptIn` BOOLEAN NOT NULL,
    `status` ENUM('pending', 'confirmed', 'revoked') NOT NULL DEFAULT 'pending',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `confirmedAt` DATETIME(3) NULL,
    `revokedAt` DATETIME(3) NULL,
    `verificationTokenHash` CHAR(64) NULL,
    `verificationExpiresAt` DATETIME(3) NULL,

    UNIQUE INDEX `Signature_verificationTokenHash_key`(`verificationTokenHash`),
    INDEX `Signature_campaignId_status_id_idx`(`campaignId`, `status`, `id`),
    UNIQUE INDEX `Signature_campaignId_email_key`(`campaignId`, `email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Category` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(100) NOT NULL,

    UNIQUE INDEX `Category_name_key`(`name`),
    UNIQUE INDEX `Category_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CampaignCategory` (
    `campaignId` VARCHAR(30) NOT NULL,
    `categoryId` INTEGER NOT NULL,

    INDEX `CampaignCategory_categoryId_campaignId_idx`(`categoryId`, `campaignId`),
    PRIMARY KEY (`campaignId`, `categoryId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MilestoneDefinition` (
    `threshold` INTEGER UNSIGNED NOT NULL,
    `switchAt` INTEGER UNSIGNED NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`threshold`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CampaignMilestone` (
    `campaignId` VARCHAR(30) NOT NULL,
    `threshold` INTEGER UNSIGNED NOT NULL,
    `reachedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`campaignId`, `threshold`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Campaign` ADD CONSTRAINT `Campaign_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Signature` ADD CONSTRAINT `Signature_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CampaignCategory` ADD CONSTRAINT `CampaignCategory_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CampaignCategory` ADD CONSTRAINT `CampaignCategory_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CampaignMilestone` ADD CONSTRAINT `CampaignMilestone_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;


INSERT INTO `Category` (`name`, `slug`) VALUES
    ('Arbete & arbetsvillkor', 'arbete-arbetsvillkor'),
    ('Demokrati', 'demokrati'),
    ('Djurrätt', 'djurratt'),
    ('Ekonomi', 'ekonomi'),
    ('Företag & storföretag', 'foretag-storforetag'),
    ('Försvar', 'forsvar'),
    ('Funktionsvariation', 'funktionsvariation'),
    ('Hälsa', 'halsa'),
    ('HBTQ', 'hbtq'),
    ('Infrastruktur', 'infrastruktur'),
    ('Jämlikhet', 'jamlikhet'),
    ('Jämställdhet', 'jamstalldhet'),
    ('Kultur', 'kultur'),
    ('Lag & rätt', 'lag-ratt'),
    ('Mänskliga rättigheter', 'manskliga-rattigheter'),
    ('Miljö & energi', 'miljo-energi'),
    ('Nedskärningar', 'nedskarningar'),
    ('Personlig integritet', 'personlig-integritet'),
    ('Privatisering & utförsäljning', 'privatisering-utforsaljning'),
    ('Rasism & diskriminering', 'rasism-diskriminering'),
    ('Sjukförsäkring', 'sjukforsakring'),
    ('Utbildning', 'utbildning'),
    ('Välfärd', 'valfard'),
    ('Vården', 'varden');

INSERT INTO `MilestoneDefinition` (`threshold`, `switchAt`) VALUES
    (10, 9),
    (25, 21),
    (50, 46),
    (100, 91),
    (500, 451),
    (1000, 981),
    (2500, 2491),
    (5000, 4951),
    (7500, 7451),
    (10000, 9951),
    (15000, 14991),
    (20000, 19981),
    (25000, 24981),
    (30000, 29991),
    (40000, 39951),
    (50000, 49951),
    (60000, 59001),
    (80000, 79001),
    (100000, 99001),
    (150000, 149000),
    (200000, 199000),
    (250000, 249000),
    (300000, 299000),
    (350000, 349000),
    (400000, 399000),
    (450000, 449000),
    (500000, NULL);
