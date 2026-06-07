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
import { Brand } from '../brands/brand.entity';
import { BrandResponseDto } from '../brands/dto/brand-response.dto';
import { BrandsService } from '../brands/brands.service';
import { VehicleCacheService } from '../cache/vehicle-cache.service';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { CreateVehicleModelDto } from './dto/create-vehicle-model.dto';
import { UpdateVehicleModelDto } from './dto/update-vehicle-model.dto';
import { VehicleModelResponseDto } from './dto/vehicle-model-response.dto';
import { VehicleModel } from './vehicle-model.entity';

export const VEHICLE_MODELS_REPOSITORY = 'VEHICLE_MODELS_REPOSITORY';

export interface VehicleModelsRepository {
  create(partial: Partial<VehicleModel>): VehicleModel;
  find(options?: unknown): Promise<VehicleModel[]>;
  findOne(options: FindOneOptions<VehicleModel>): Promise<VehicleModel | null>;
  save(vehicleModel: VehicleModel): Promise<VehicleModel>;
}

type DatabaseErrorRecord = {
  driverError?: unknown;
  message?: unknown;
  number?: unknown;
};

@Injectable()
export class VehicleModelsService {
  constructor(
    @Inject(VEHICLE_MODELS_REPOSITORY)
    private readonly vehicleModelsRepository: VehicleModelsRepository,
    private readonly brandsService: BrandsService,
    @Optional()
    private readonly vehicleCacheService?: VehicleCacheService,
    @Optional()
    private readonly auditService?: AuditService,
  ) {}

  async create(
    createVehicleModelDto: CreateVehicleModelDto,
    currentUser: AuthenticatedUser,
  ): Promise<VehicleModelResponseDto> {
    const brand = await this.findActiveBrand(createVehicleModelDto.brand_id);
    await this.ensureUniqueActiveNameForBrand(
      createVehicleModelDto.name,
      brand.id,
    );

    const vehicleModel = this.vehicleModelsRepository.create({
      name: createVehicleModelDto.name,
      brand_id: brand.id,
      brand,
      created_by: currentUser.id,
      deleted_at: null,
    });

    const savedVehicleModel = await this.saveVehicleModel(vehicleModel);
    await this.recordAudit(
      'vehicle_model.create',
      savedVehicleModel.id,
      currentUser,
      {
        name: savedVehicleModel.name,
        brand_id: savedVehicleModel.brand_id,
      },
    );

    return VehicleModelResponseDto.fromEntity(savedVehicleModel);
  }

  async findAll(): Promise<VehicleModelResponseDto[]> {
    const vehicleModels = await this.vehicleModelsRepository.find({
      where: { deleted_at: IsNull() },
      relations: { brand: true },
      order: { name: 'ASC' },
    } as never);

    return vehicleModels.map(VehicleModelResponseDto.fromEntity);
  }

  async findOne(id: string): Promise<VehicleModelResponseDto> {
    const vehicleModel = await this.findActiveVehicleModel(id);

    return VehicleModelResponseDto.fromEntity(vehicleModel);
  }

  async update(
    id: string,
    updateVehicleModelDto: UpdateVehicleModelDto,
  ): Promise<VehicleModelResponseDto> {
    const vehicleModel = await this.findActiveVehicleModel(id);
    const brand = updateVehicleModelDto.brand_id
      ? await this.findActiveBrand(updateVehicleModelDto.brand_id)
      : vehicleModel.brand;
    const name = updateVehicleModelDto.name ?? vehicleModel.name;

    if (name !== vehicleModel.name || brand.id !== vehicleModel.brand_id) {
      await this.ensureUniqueActiveNameForBrand(name, brand.id, vehicleModel.id);
      vehicleModel.name = name;
      vehicleModel.brand_id = brand.id;
      vehicleModel.brand = brand;
    }

    const savedVehicleModel = await this.saveVehicleModel(vehicleModel);
    await this.recordAudit('vehicle_model.update', savedVehicleModel.id, undefined, {
      name: savedVehicleModel.name,
      brand_id: savedVehicleModel.brand_id,
    });

    return VehicleModelResponseDto.fromEntity(savedVehicleModel);
  }

  async remove(id: string): Promise<VehicleModelResponseDto> {
    const vehicleModel = await this.findActiveVehicleModel(id);
    vehicleModel.deleted_at = new Date();

    const savedVehicleModel = await this.saveVehicleModel(vehicleModel);
    await this.recordAudit('vehicle_model.delete', savedVehicleModel.id);

    return VehicleModelResponseDto.fromEntity(savedVehicleModel);
  }

  private async findActiveBrand(id: string): Promise<Brand> {
    try {
      const brand = await this.brandsService.findOne(id);
      return this.toBrandEntity(brand);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new NotFoundException('Brand not found');
      }

      throw error;
    }
  }

  private async findActiveVehicleModel(id: string): Promise<VehicleModel> {
    const vehicleModel = await this.vehicleModelsRepository.findOne({
      where: { id, deleted_at: IsNull() },
      relations: { brand: true },
    } as never);

    if (!vehicleModel) {
      throw new NotFoundException('Vehicle model not found');
    }

    return vehicleModel;
  }

  private async ensureUniqueActiveNameForBrand(
    name: string,
    brandId: string,
    ignoredVehicleModelId?: string,
  ): Promise<void> {
    const vehicleModel = await this.vehicleModelsRepository.findOne({
      where: { name, brand_id: brandId, deleted_at: IsNull() },
    } as never);

    if (vehicleModel && vehicleModel.id !== ignoredVehicleModelId) {
      throw new ConflictException(
        'Active vehicle model name already exists for this brand',
      );
    }
  }

  private async saveVehicleModel(
    vehicleModel: VehicleModel,
  ): Promise<VehicleModel> {
    try {
      const savedVehicleModel =
        await this.vehicleModelsRepository.save(vehicleModel);
      await this.invalidateVehicleCache();

      return savedVehicleModel;
    } catch (error) {
      if (this.isSqlServerUniqueViolation(error)) {
        throw new ConflictException(
          'Active vehicle model name already exists for this brand',
        );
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
        resource: 'vehicle_model',
        resource_id: resourceId,
        status: AuditStatus.SUCCESS,
        metadata,
      });
    } catch {
      return undefined;
    }
  }

  private toBrandEntity(brand: BrandResponseDto): Brand {
    return {
      id: brand.id,
      name: brand.name,
      created_at: brand.created_at,
      updated_at: brand.updated_at,
      deleted_at: brand.deleted_at,
      created_by: brand.created_by,
    };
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

export class InMemoryVehicleModelsRepository
  implements VehicleModelsRepository
{
  private readonly vehicleModels = new Map<string, VehicleModel>();

  create(partial: Partial<VehicleModel>): VehicleModel {
    const now = new Date();
    const brand = partial.brand ?? this.emptyBrand(partial.brand_id);

    return {
      id: partial.id ?? randomUUID(),
      name: partial.name ?? '',
      brand_id: partial.brand_id ?? brand.id,
      brand,
      created_at: partial.created_at ?? now,
      updated_at: partial.updated_at ?? now,
      deleted_at: partial.deleted_at ?? null,
      created_by: partial.created_by ?? null,
    };
  }

  async find(): Promise<VehicleModel[]> {
    return [...this.vehicleModels.values()]
      .filter((vehicleModel) => vehicleModel.deleted_at === null)
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  async findOne(
    options: FindOneOptions<VehicleModel>,
  ): Promise<VehicleModel | null> {
    const where = options.where as Partial<Record<keyof VehicleModel, unknown>>;

    return (
      [...this.vehicleModels.values()].find((vehicleModel) => {
        return Object.entries(where).every(([key, value]) => {
          if (key === 'deleted_at') {
            return vehicleModel.deleted_at === null;
          }

          return vehicleModel[key as keyof VehicleModel] === value;
        });
      }) ?? null
    );
  }

  async save(vehicleModel: VehicleModel): Promise<VehicleModel> {
    vehicleModel.updated_at = new Date();
    this.vehicleModels.set(vehicleModel.id, vehicleModel);
    return vehicleModel;
  }

  private emptyBrand(id?: string): Brand {
    const now = new Date();

    return {
      id: id ?? '',
      name: '',
      created_at: now,
      updated_at: now,
      deleted_at: null,
      created_by: null,
    };
  }
}
