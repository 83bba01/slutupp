-- AlterTable
ALTER TABLE `Campaign` ADD COLUMN `swishMessage` VARCHAR(50) NULL,
    ADD COLUMN `swishQr` MEDIUMBLOB NULL;

-- CreateTable
CREATE TABLE `CampaignEditor` (
    `campaignId` VARCHAR(30) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `acceptedAt` DATETIME(3) NULL,

    PRIMARY KEY (`campaignId`, `email`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CampaignCredential` (
    `hash` CHAR(64) NOT NULL,
    `campaignId` VARCHAR(30) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `purpose` VARCHAR(24) NOT NULL,
    `value` VARCHAR(254) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expiresAt` DATETIME(3) NOT NULL,

    INDEX `CampaignCredential_campaignId_email_purpose_idx`(`campaignId`, `email`, `purpose`),
    INDEX `CampaignCredential_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`hash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CampaignChange` (
    `id` VARCHAR(30) NOT NULL,
    `campaignId` VARCHAR(30) NOT NULL,
    `actorEmail` VARCHAR(254) NOT NULL,
    `field` VARCHAR(32) NOT NULL,
    `before` LONGTEXT NULL,
    `after` LONGTEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CampaignChange_campaignId_createdAt_idx`(`campaignId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `CampaignEditor` ADD CONSTRAINT `CampaignEditor_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CampaignCredential` ADD CONSTRAINT `CampaignCredential_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CampaignChange` ADD CONSTRAINT `CampaignChange_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

