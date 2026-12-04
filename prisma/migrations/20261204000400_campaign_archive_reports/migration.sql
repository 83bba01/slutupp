-- AlterTable
ALTER TABLE `Campaign` ADD COLUMN `archivedAt` DATETIME(3) NULL,
    MODIFY `status` ENUM('draft', 'published', 'closed', 'archived') NOT NULL DEFAULT 'draft';

-- CreateTable
CREATE TABLE `CampaignImage` (
    `campaignId` VARCHAR(30) NOT NULL,
    `content` MEDIUMBLOB NOT NULL,

    PRIMARY KEY (`campaignId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SignatureRequest` (
    `id` VARCHAR(30) NOT NULL,
    `campaignId` VARCHAR(30) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `message` TEXT NOT NULL,
    `requestedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `notifiedAt` DATETIME(3) NULL,

    INDEX `SignatureRequest_requestedAt_idx`(`requestedAt`),
    INDEX `SignatureRequest_campaignId_email_requestedAt_idx`(`campaignId`, `email`, `requestedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Campaign_status_archivedAt_idx` ON `Campaign`(`status`, `archivedAt`);

-- AddForeignKey
ALTER TABLE `CampaignImage` ADD CONSTRAINT `CampaignImage_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SignatureRequest` ADD CONSTRAINT `SignatureRequest_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

