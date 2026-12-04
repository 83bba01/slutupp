ALTER TABLE `Signature` ADD COLUMN `commentVisible` BOOLEAN NOT NULL DEFAULT false;
UPDATE `Signature` SET `commentVisible` = true WHERE `comment` IS NOT NULL AND LENGTH(TRIM(`comment`)) > 0;
CREATE INDEX `signature_recent_idx` ON `Signature` (`campaignId`, `status`, `createdAt`, `id`);
CREATE INDEX `signature_comments_idx` ON `Signature` (`campaignId`, `status`, `commentVisible`, `createdAt`, `id`);

CREATE TABLE `CommentReport` (
    `id` VARCHAR(30) NOT NULL,
    `signatureId` VARCHAR(30) NOT NULL,
    `reason` TEXT NOT NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'pending',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reviewedAt` DATETIME(3) NULL,
    `reviewedBy` VARCHAR(254) NULL,
    PRIMARY KEY (`id`),
    INDEX `CommentReport_status_createdAt_idx` (`status`, `createdAt`),
    INDEX `CommentReport_signatureId_status_idx` (`signatureId`, `status`),
    CONSTRAINT `CommentReport_signatureId_fkey` FOREIGN KEY (`signatureId`) REFERENCES `Signature` (`id`) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
