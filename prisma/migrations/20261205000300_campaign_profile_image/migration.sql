CREATE TABLE `CampaignProfileImage` (
    `campaignId` VARCHAR(30) NOT NULL,
    `content` MEDIUMBLOB NOT NULL,
    PRIMARY KEY (`campaignId`),
    CONSTRAINT `CampaignProfileImage_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
