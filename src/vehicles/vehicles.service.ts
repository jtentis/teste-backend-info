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
import { VehicleModelResponseDto } from '../vehicle-models/dto/vehicle-model-response.dto';
import { VehicleModel } from '../vehicle-models/vehicle-model.entity';
import { VehicleModelsService } from '../vehicle-models/vehicle-models.service';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { VehicleResponseDto } from './dto/vehicle-response.dto';
import { normalizeLicensePlate } from './utils/normalize-license-plate';
import { Vehicle } from './vehicle.entity';

export const VEHICLES_REPOSITORY = 'VEHICLES_REPOSITORY';

export interface VehicleListFilters {
  license_plate?: string;
  model_id?: string;
  brand_id?: string;
  year?: number;
}

export interface VehiclesRepository {
  create(partial: Partial<Vehicle>): Vehicle;
  find(options?: unknown): Promise<Vehicle[]>;
  findOne(options: FindOneOptions<Vehicle>): Promise<Vehicle | null>;
  save(vehicle: Vehicle): Promise<Vehicle>;
}

type DatabaseErrorRecord = {
  driverError?: unknown;
  message?: unknown;
  number?: unknown;
};

type VehicleIdentifier = 'license_plate' | 'chassis' | 'renavam';

@Injectable()
export class VehiclesService {
  constructor(
    @Inject(VEHICLES_REPOSITORY)
    private readonly vehiclesRepository: VehiclesRepository,
    private readonly vehicleModelsService: VehicleModelsService,
    @Optional()
    private readonly vehicleCacheService?: VehicleCacheService,
    @Optional()
    private readonly auditService?: AuditService,
  ) {}

  async create(
    createVehicleDto: CreateVehicleDto,
    currentUser: AuthenticatedUser,
  ): Promise<VehicleResponseDto> {
    const model = await this.findActiveVehicleModel(createVehicleDto.model_id);
    const identifiers = this.normalizeIdentifiers(createVehicleDto);
    await this.ensureUniqueActiveIdentifiers(identifiers);

    const vehicle = this.vehiclesRepository.create({
      ...identifiers,
      year: createVehicleDto.year,
      model_id: model.id,
      model,
      created_by: currentUser.id,
      deleted_at: null,
    });

    const savedVehicle = await this.saveVehicle(vehicle);
    await this.recordAudit('vehicle.create', savedVehicle.id, currentUser, {
      license_plate: savedVehicle.license_plate,
      model_id: savedVehicle.model_id,
    });

    return VehicleResponseDto.fromEntity(savedVehicle);
  }

  async findAll(
    filters: VehicleListFilters = {},
  ): Promise<VehicleResponseDto[]> {
    const cachedVehicles = await this.vehicleCacheService?.getList(filters);

    if (cachedVehicles !== undefined) {
      return cachedVehicles;
    }

    const where = this.buildListWhere(filters);
    const vehicles = await this.vehiclesRepository.find({
      where,
      relations: { model: { brand: true } },
      order: { license_plate: 'ASC' },
    } as never);

    const response = vehicles
      .filter((vehicle) => this.hasActiveVehicleRelations(vehicle))
      .map(VehicleResponseDto.fromEntity);

    await this.vehicleCacheService?.setList(filters, response);

    return response;
  }

  async findOne(id: string): Promise<VehicleResponseDto> {
    const cachedVehicle = await this.vehicleCacheService?.getById(id);

    if (cachedVehicle !== undefined) {
      return cachedVehicle;
    }

    const vehicle = await this.findActiveVehicle(id);

    const response = VehicleResponseDto.fromEntity(vehicle);

    await this.vehicleCacheService?.setById(id, response);

    return response;
  }

  async update(
    id: string,
    updateVehicleDto: UpdateVehicleDto,
  ): Promise<VehicleResponseDto> {
    const vehicle = await this.findActiveVehicle(id);
    const model = updateVehicleDto.model_id
      ? await this.findActiveVehicleModel(updateVehicleDto.model_id)
      : vehicle.model;
    const identifiers = this.normalizeIdentifiers({
      license_plate: updateVehicleDto.license_plate ?? vehicle.license_plate,
      chassis: updateVehicleDto.chassis ?? vehicle.chassis,
      renavam: updateVehicleDto.renavam ?? vehicle.renavam,
    });

    await this.ensureUniqueActiveIdentifiers(identifiers, vehicle.id);

    vehicle.license_plate = identifiers.license_plate;
    vehicle.chassis = identifiers.chassis;
    vehicle.renavam = identifiers.renavam;
    vehicle.year = updateVehicleDto.year ?? vehicle.year;
    vehicle.model_id = model.id;
    vehicle.model = model;

    const savedVehicle = await this.saveVehicle(vehicle);
    await this.recordAudit('vehicle.update', savedVehicle.id, undefined, {
      license_plate: savedVehicle.license_plate,
      model_id: savedVehicle.model_id,
    });

    return VehicleResponseDto.fromEntity(savedVehicle);
  }

  async remove(id: string): Promise<VehicleResponseDto> {
    const vehicle = await this.findActiveVehicle(id);
    vehicle.deleted_at = new Date();

    const savedVehicle = await this.saveVehicle(vehicle);
    await this.recordAudit('vehicle.delete', savedVehicle.id);

    return VehicleResponseDto.fromEntity(savedVehicle);
  }

  private async findActiveVehicle(id: string): Promise<Vehicle> {
    const vehicle = await this.vehiclesRepository.findOne({
      where: { id, deleted_at: IsNull() },
      relations: { model: { brand: true } },
    } as never);

    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    if (!this.hasActiveVehicleRelations(vehicle)) {
      throw new NotFoundException('Vehicle not found');
    }

    return vehicle;
  }

  private async findActiveVehicleModel(id: string): Promise<VehicleModel> {
    try {
      const vehicleModel = await this.vehicleModelsService.findOne(id);
      return this.toVehicleModelEntity(vehicleModel);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new NotFoundException('Vehicle model not found');
      }

      throw error;
    }
  }

  private async ensureUniqueActiveIdentifiers(
    identifiers: Record<VehicleIdentifier, string>,
    ignoredVehicleId?: string,
  ): Promise<void> {
    for (const identifier of this.vehicleIdentifiers()) {
      const vehicle = await this.vehiclesRepository.findOne({
        where: {
          [identifier]: identifiers[identifier],
          deleted_at: IsNull(),
        },
      } as never);

      if (vehicle && vehicle.id !== ignoredVehicleId) {
        throw new ConflictException(
          `Active vehicle ${identifier} already exists`,
        );
      }
    }
  }

  private async saveVehicle(vehicle: Vehicle): Promise<Vehicle> {
    try {
      const savedVehicle = await this.vehiclesRepository.save(vehicle);
      await this.vehicleCacheService?.invalidateVehicles();

      return savedVehicle;
    } catch (error) {
      if (this.isSqlServerUniqueViolation(error)) {
        throw new ConflictException('Active vehicle identifier already exists');
      }

      throw error;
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
        resource: 'vehicle',
        resource_id: resourceId,
        status: AuditStatus.SUCCESS,
        metadata,
      });
    } catch {
      return undefined;
    }
  }

  private buildListWhere(
    filters: VehicleListFilters,
  ): Record<string, unknown> {
    const where: Record<string, unknown> = { deleted_at: IsNull() };

    if (filters.license_plate) {
      where.license_plate = normalizeLicensePlate(filters.license_plate);
    }

    if (filters.model_id) {
      where.model_id = filters.model_id;
    }

    if (filters.year) {
      where.year = filters.year;
    }

    if (filters.brand_id) {
      where.model = { brand_id: filters.brand_id };
    }

    return where;
  }

  private normalizeIdentifiers(
    identifiers: Record<VehicleIdentifier, string>,
  ): Record<VehicleIdentifier, string> {
    return {
      license_plate: normalizeLicensePlate(identifiers.license_plate),
      chassis: identifiers.chassis.trim(),
      renavam: identifiers.renavam.trim(),
    };
  }

  private toVehicleModelEntity(
    vehicleModel: VehicleModelResponseDto,
  ): VehicleModel {
    return {
      id: vehicleModel.id,
      name: vehicleModel.name,
      brand_id: vehicleModel.brand_id,
      brand: {
        id: vehicleModel.brand.id,
        name: vehicleModel.brand.name,
        created_at: new Date(),
        updated_at: new Date(),
        deleted_at: null,
        created_by: null,
      },
      created_at: vehicleModel.created_at,
      updated_at: vehicleModel.updated_at,
      deleted_at: vehicleModel.deleted_at,
      created_by: vehicleModel.created_by,
    };
  }

  private vehicleIdentifiers(): VehicleIdentifier[] {
    return ['license_plate', 'chassis', 'renavam'];
  }

  private hasActiveVehicleRelations(vehicle: Vehicle): boolean {
    return (
      vehicle.model !== undefined &&
      vehicle.model !== null &&
      vehicle.model.deleted_at === null &&
      vehicle.model.brand !== undefined &&
      vehicle.model.brand !== null &&
      vehicle.model.brand.deleted_at === null
    );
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

type VehicleWhere = Partial<
  Record<keyof Vehicle, unknown> & { model: { brand_id?: string } }
>;

export class InMemoryVehiclesRepository implements VehiclesRepository {
  private readonly vehicles = new Map<string, Vehicle>();

  create(partial: Partial<Vehicle>): Vehicle {
    const now = new Date();
    const model = partial.model ?? this.emptyVehicleModel(partial.model_id);

    return {
      id: partial.id ?? randomUUID(),
      license_plate: partial.license_plate ?? '',
      chassis: partial.chassis ?? '',
      renavam: partial.renavam ?? '',
      year: partial.year ?? 1900,
      model_id: partial.model_id ?? model.id,
      model,
      created_at: partial.created_at ?? now,
      updated_at: partial.updated_at ?? now,
      deleted_at: partial.deleted_at ?? null,
      created_by: partial.created_by ?? null,
    };
  }

  async find(options?: unknown): Promise<Vehicle[]> {
    const where = this.getWhere(options);

    return [...this.vehicles.values()]
      .filter((vehicle) => this.matchesWhere(vehicle, where))
      .sort((left, right) =>
        left.license_plate.localeCompare(right.license_plate),
      );
  }

  async findOne(options: FindOneOptions<Vehicle>): Promise<Vehicle | null> {
    const where = this.getWhere(options);

    return (
      [...this.vehicles.values()].find((vehicle) =>
        this.matchesWhere(vehicle, where),
      ) ?? null
    );
  }

  async save(vehicle: Vehicle): Promise<Vehicle> {
    vehicle.updated_at = new Date();
    this.vehicles.set(vehicle.id, vehicle);
    return vehicle;
  }

  private getWhere(options?: unknown): VehicleWhere {
    if (typeof options !== 'object' || options === null) {
      return {};
    }

    const withWhere = options as { where?: VehicleWhere };

    return withWhere.where ?? {};
  }

  private matchesWhere(vehicle: Vehicle, where: VehicleWhere): boolean {
    return Object.entries(where).every(([key, value]) => {
      if (key === 'deleted_at') {
        return vehicle.deleted_at === null;
      }

      if (key === 'model') {
        const modelWhere = value as { brand_id?: string };
        return modelWhere.brand_id
          ? vehicle.model.brand_id === modelWhere.brand_id
          : true;
      }

      return vehicle[key as keyof Vehicle] === value;
    });
  }

  private emptyVehicleModel(id?: string): VehicleModel {
    const now = new Date();

    return {
      id: id ?? '',
      name: '',
      brand_id: '',
      brand: {
        id: '',
        name: '',
        created_at: now,
        updated_at: now,
        deleted_at: null,
        created_by: null,
      },
      created_at: now,
      updated_at: now,
      deleted_at: null,
      created_by: null,
    };
  }
}
