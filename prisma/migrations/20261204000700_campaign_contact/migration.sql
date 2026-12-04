CREATE TABLE `CampaignContact` (
    `id` VARCHAR(30) NOT NULL,
    `campaignId` VARCHAR(30) NOT NULL,
    `senderName` VARCHAR(100) NOT NULL,
    `senderEmail` VARCHAR(254) NOT NULL,
    `recipient` VARCHAR(254) NOT NULL,
    `message` TEXT NOT NULL,
    `delivery` VARCHAR(16) NOT NULL DEFAULT 'pending',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`),
    INDEX `CampaignContact_createdAt_idx` (`createdAt`),
    INDEX `CampaignContact_campaignId_createdAt_idx` (`campaignId`, `createdAt`),
    CONSTRAINT `CampaignContact_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign` (`id`) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
