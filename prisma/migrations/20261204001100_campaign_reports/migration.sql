CREATE TABLE `CampaignReport` (
    `id` VARCHAR(30) NOT NULL,
    `campaignId` VARCHAR(30) NOT NULL,
    `reason` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reviewedAt` DATETIME(3) NULL,
    PRIMARY KEY (`id`),
    INDEX `CampaignReport_reviewedAt_createdAt_idx` (`reviewedAt`, `createdAt`),
    INDEX `CampaignReport_campaignId_reviewedAt_idx` (`campaignId`, `reviewedAt`),
    CONSTRAINT `CampaignReport_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
