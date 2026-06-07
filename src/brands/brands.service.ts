import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { FindOneOptions, IsNull } from 'typeorm';

import { AuditService } from '../audit/audit.service';
import { AuditStatus } from '../audit/audit-event.type';
import { VehicleCacheService } from '../cache/vehicle-cache.service';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { Brand } from './brand.entity';
import { BrandResponseDto } from './dto/brand-response.dto';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';

export const BRANDS_REPOSITORY = 'BRANDS_REPOSITORY';

export interface BrandsRepository {
  create(partial: Partial<Brand>): Brand;
  find(options?: unknown): Promise<Brand[]>;
  findOne(options: FindOneOptions<Brand>): Promise<Brand | null>;
  save(brand: Brand): Promise<Brand>;
}

type DatabaseErrorRecord = {
  driverError?: unknown;
  message?: unknown;
  number?: unknown;
};

@Injectable()
export class BrandsService {
  constructor(
    @Inject(BRANDS_REPOSITORY)
    private readonly brandsRepository: BrandsRepository,
    @Optional()
    private readonly vehicleCacheService?: VehicleCacheService,
    @Optional()
    private readonly auditService?: AuditService,
  ) {}

  async create(
    createBrandDto: CreateBrandDto,
    currentUser: AuthenticatedUser,
  ): Promise<BrandResponseDto> {
    await this.ensureUniqueActiveName(createBrandDto.name);

    const brand = this.brandsRepository.create({
      name: createBrandDto.name,
      created_by: currentUser.id,
      deleted_at: null,
    });

    const savedBrand = await this.saveBrand(brand);
    await this.recordAudit('brand.create', savedBrand.id, currentUser, {
      name: savedBrand.name,
    });

    return BrandResponseDto.fromEntity(savedBrand);
  }

  async findAll(): Promise<BrandResponseDto[]> {
    const brands = await this.brandsRepository.find({
      where: { deleted_at: IsNull() },
      order: { name: 'ASC' },
    } as never);

    return brands.map(BrandResponseDto.fromEntity);
  }

  async findOne(id: string): Promise<BrandResponseDto> {
    const brand = await this.findActiveBrand(id);

    return BrandResponseDto.fromEntity(brand);
  }

  async update(
    id: string,
    updateBrandDto: UpdateBrandDto,
  ): Promise<BrandResponseDto> {
    const brand = await this.findActiveBrand(id);

    if (updateBrandDto.name && updateBrandDto.name !== brand.name) {
      await this.ensureUniqueActiveName(updateBrandDto.name);
      brand.name = updateBrandDto.name;
    }

    const savedBrand = await this.saveBrand(brand);
    await this.recordAudit('brand.update', savedBrand.id, undefined, {
      name: savedBrand.name,
    });

    return BrandResponseDto.fromEntity(savedBrand);
  }

  async remove(id: string): Promise<BrandResponseDto> {
    const brand = await this.findActiveBrand(id);
    brand.deleted_at = new Date();

    const savedBrand = await this.saveBrand(brand);
    await this.recordAudit('brand.delete', savedBrand.id);

    return BrandResponseDto.fromEntity(savedBrand);
  }

  private async findActiveBrand(id: string): Promise<Brand> {
    const brand = await this.brandsRepository.findOne({
      where: { id, deleted_at: IsNull() },
    });

    if (!brand) {
      throw new NotFoundException('Brand not found');
    }

    return brand;
  }

  private async ensureUniqueActiveName(name: string): Promise<void> {
    const brand = await this.brandsRepository.findOne({
      where: { name, deleted_at: IsNull() },
    });

    if (brand) {
      throw new ConflictException('Active brand name already exists');
    }
  }

  private async saveBrand(brand: Brand): Promise<Brand> {
    try {
      const savedBrand = await this.brandsRepository.save(brand);
      await this.invalidateVehicleCache();

      return savedBrand;
    } catch (error) {
      if (this.isSqlServerUniqueViolation(error)) {
        throw new ConflictException('Active brand name already exists');
      }

      throw error;
    }
  }

  private async invalidateVehicleCache(): Promise<void> {
    try {
      await this.vehicleCacheService?.invalidateVehicles();
    } catch {
      return undefined;
    }
  }

  private async recordAudit(
    action: string,
    resourceId: string,
    actor?: AuthenticatedUser,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.auditService?.record({
        action,
        actor,
        resource: 'brand',
        resource_id: resourceId,
        status: AuditStatus.SUCCESS,
        metadata,
      });
    } catch {
      return undefined;
    }
  }

  private isSqlServerUniqueViolation(error: unknown): boolean {
    const errorRecord = this.asDatabaseErrorRecord(error);
    const driverErrorRecord = this.asDatabaseErrorRecord(errorRecord?.driverError);
    const numbers = [errorRecord?.number, driverErrorRecord?.number];

    return numbers.some((number) => number === 2601 || number === 2627);
  }

  private asDatabaseErrorRecord(
    value: unknown,
  ): DatabaseErrorRecord | undefined {
    if (typeof value !== 'object' || value === null) {
      return undefined;
    }

    return value as DatabaseErrorRecord;
  }
}

export class InMemoryBrandsRepository implements BrandsRepository {
  private readonly brands = new Map<string, Brand>();

  create(partial: Partial<Brand>): Brand {
    const now = new Date();

    return {
      id: partial.id ?? randomUUID(),
      name: partial.name ?? '',
      created_at: partial.created_at ?? now,
      updated_at: partial.updated_at ?? now,
      deleted_at: partial.deleted_at ?? null,
      created_by: partial.created_by ?? null,
    };
  }

  async find(): Promise<Brand[]> {
    return [...this.brands.values()]
      .filter((brand) => brand.deleted_at === null)
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  async findOne(options: FindOneOptions<Brand>): Promise<Brand | null> {
    const where = options.where as Partial<Record<keyof Brand, unknown>>;

    return (
      [...this.brands.values()].find((brand) => {
        return Object.entries(where).every(([key, value]) => {
          if (key === 'deleted_at') {
            return brand.deleted_at === null;
          }

          return brand[key as keyof Brand] === value;
        });
      }) ?? null
    );
  }

  async save(brand: Brand): Promise<Brand> {
    brand.updated_at = new Date();
    this.brands.set(brand.id, brand);
    return brand;
  }
}
