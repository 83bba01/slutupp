ALTER TABLE `Signature`
    ADD COLUMN `updateUnsubscribeToken` VARCHAR(43) NULL,
    ADD UNIQUE INDEX `Signature_updateUnsubscribeToken_key` (`updateUnsubscribeToken`),
    ADD INDEX `campaign_update_recipients_idx` (`campaignId`, `status`, `emailUpdatesOptIn`, `id`);

CREATE TABLE `CampaignUpdate` (
    `id` VARCHAR(30) NOT NULL,
    `campaignId` VARCHAR(30) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `body` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `editedAt` DATETIME(3) NULL,
    `mailRequested` BOOLEAN NOT NULL DEFAULT FALSE,
    `mailFinishedAt` DATETIME(3) NULL,
    `mailCursor` VARCHAR(30) NULL,
    `mailSent` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `mailFailed` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (`id`),
    INDEX `CampaignUpdate_campaignId_createdAt_idx` (`campaignId`, `createdAt`),
    INDEX `campaign_update_mail_queue_idx` (`mailRequested`, `mailFinishedAt`, `createdAt`),
    CONSTRAINT `CampaignUpdate_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `Campaign` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE INDEX `SignatureRequest_campaignId_requestedAt_idx` ON `SignatureRequest` (`campaignId`, `requestedAt`);
