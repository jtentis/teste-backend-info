import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInitialSchema1710000000000 implements MigrationInterface {
  name = 'CreateInitialSchema1710000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE users (
        id uniqueidentifier NOT NULL CONSTRAINT PK_users PRIMARY KEY DEFAULT NEWID(),
        nickname nvarchar(80) NOT NULL,
        name nvarchar(150) NOT NULL,
        email nvarchar(255) NOT NULL,
        password_hash nvarchar(255) NOT NULL,
        created_at datetime2 NOT NULL CONSTRAINT DF_users_created_at DEFAULT SYSUTCDATETIME(),
        updated_at datetime2 NOT NULL CONSTRAINT DF_users_updated_at DEFAULT SYSUTCDATETIME(),
        deleted_at datetime2 NULL,
        created_by uniqueidentifier NULL,
        CONSTRAINT FK_users_created_by FOREIGN KEY (created_by) REFERENCES users(id)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IX_users_active_email
      ON users(email)
      WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IX_users_active_nickname
      ON users(nickname)
      WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE brands (
        id uniqueidentifier NOT NULL CONSTRAINT PK_brands PRIMARY KEY DEFAULT NEWID(),
        name nvarchar(120) NOT NULL,
        created_at datetime2 NOT NULL CONSTRAINT DF_brands_created_at DEFAULT SYSUTCDATETIME(),
        updated_at datetime2 NOT NULL CONSTRAINT DF_brands_updated_at DEFAULT SYSUTCDATETIME(),
        deleted_at datetime2 NULL,
        created_by uniqueidentifier NULL,
        CONSTRAINT FK_brands_created_by FOREIGN KEY (created_by) REFERENCES users(id)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IX_brands_active_name
      ON brands(name)
      WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE models (
        id uniqueidentifier NOT NULL CONSTRAINT PK_models PRIMARY KEY DEFAULT NEWID(),
        name nvarchar(120) NOT NULL,
        brand_id uniqueidentifier NOT NULL,
        created_at datetime2 NOT NULL CONSTRAINT DF_models_created_at DEFAULT SYSUTCDATETIME(),
        updated_at datetime2 NOT NULL CONSTRAINT DF_models_updated_at DEFAULT SYSUTCDATETIME(),
        deleted_at datetime2 NULL,
        created_by uniqueidentifier NULL,
        CONSTRAINT FK_models_brand_id FOREIGN KEY (brand_id) REFERENCES brands(id),
        CONSTRAINT FK_models_created_by FOREIGN KEY (created_by) REFERENCES users(id)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IX_models_active_brand_name
      ON models(brand_id, name)
      WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE vehicles (
        id uniqueidentifier NOT NULL CONSTRAINT PK_vehicles PRIMARY KEY DEFAULT NEWID(),
        license_plate nvarchar(20) NOT NULL,
        chassis nvarchar(50) NOT NULL,
        renavam nvarchar(20) NOT NULL,
        year int NOT NULL,
        model_id uniqueidentifier NOT NULL,
        created_at datetime2 NOT NULL CONSTRAINT DF_vehicles_created_at DEFAULT SYSUTCDATETIME(),
        updated_at datetime2 NOT NULL CONSTRAINT DF_vehicles_updated_at DEFAULT SYSUTCDATETIME(),
        deleted_at datetime2 NULL,
        created_by uniqueidentifier NULL,
        CONSTRAINT FK_vehicles_model_id FOREIGN KEY (model_id) REFERENCES models(id),
        CONSTRAINT FK_vehicles_created_by FOREIGN KEY (created_by) REFERENCES users(id)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IX_vehicles_active_license_plate
      ON vehicles(license_plate)
      WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IX_vehicles_active_chassis
      ON vehicles(chassis)
      WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IX_vehicles_active_renavam
      ON vehicles(renavam)
      WHERE deleted_at IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE vehicles');
    await queryRunner.query('DROP TABLE models');
    await queryRunner.query('DROP TABLE brands');
    await queryRunner.query('DROP TABLE users');
  }
}
