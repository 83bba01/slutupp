ALTER TABLE `SignatureRequest`
    ADD COLUMN `pdfQueuedAt` DATETIME(3) NULL,
    ADD COLUMN `pdfReadyAt` DATETIME(3) NULL,
    ADD COLUMN `pdfFailedAt` DATETIME(3) NULL,
    ADD INDEX `signature_pdf_queue_idx` (`pdfReadyAt`, `pdfFailedAt`, `pdfQueuedAt`);

CREATE TABLE `SignaturePdfAccess` (
    `id` VARCHAR(30) NOT NULL,
    `requestId` VARCHAR(30) NOT NULL,
    `actorEmail` VARCHAR(254) NOT NULL,
    `download` BOOLEAN NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `SignaturePdfAccess_requestId_createdAt_idx` (`requestId`, `createdAt`),
    INDEX `SignaturePdfAccess_createdAt_idx` (`createdAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `SignaturePdfAccess_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `SignatureRequest`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
