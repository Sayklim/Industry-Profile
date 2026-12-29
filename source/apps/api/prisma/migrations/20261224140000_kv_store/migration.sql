-- CreateTable
CREATE TABLE `kv_store` (
    `k` VARCHAR(191) NOT NULL,
    `v` TEXT NOT NULL,
    `exp` DATETIME(3) NOT NULL,

    INDEX `kv_store_exp_idx`(`exp`),
    PRIMARY KEY (`k`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

