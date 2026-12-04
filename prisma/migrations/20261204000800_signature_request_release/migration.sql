ALTER TABLE `SignatureRequest`
    ADD COLUMN `releasedAt` DATETIME(3) NULL,
    ADD COLUMN `releaseNotificationStartedAt` DATETIME(3) NULL,
    ADD COLUMN `releaseNotifiedAt` DATETIME(3) NULL;
