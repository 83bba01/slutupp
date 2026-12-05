ALTER TABLE `Campaign` ADD COLUMN `publicCommentCount` INTEGER UNSIGNED NOT NULL DEFAULT 0;
ALTER TABLE `CommentReport`
    ADD COLUMN `reporterName` VARCHAR(100) NULL,
    ADD COLUMN `reporterEmail` VARCHAR(254) NULL;
ALTER TABLE `CampaignReport`
    ADD COLUMN `reporterName` VARCHAR(100) NULL,
    ADD COLUMN `reporterEmail` VARCHAR(254) NULL;

UPDATE `Campaign` AS campaign
JOIN (
    SELECT `campaignId`, COUNT(*) AS `total`
    FROM `Signature`
    WHERE `status` = 'confirmed' AND `commentVisible` = TRUE AND `comment` IS NOT NULL
    GROUP BY `campaignId`
) AS comments ON comments.`campaignId` = campaign.`id`
SET campaign.`publicCommentCount` = comments.`total`;
