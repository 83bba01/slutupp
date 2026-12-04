ALTER TABLE `Campaign`
    ADD COLUMN `publicationTokenHash` CHAR(64) NULL,
    ADD COLUMN `publicationExpiresAt` DATETIME(3) NULL,
    ADD UNIQUE INDEX `Campaign_publicationTokenHash_key` (`publicationTokenHash`);
