import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  CreateVehicleDto,
  MAX_VEHICLE_YEAR,
  MIN_VEHICLE_YEAR,
} from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { VehicleResponseDto } from './dto/vehicle-response.dto';
import { VehiclesService } from './vehicles.service';

@ApiTags('Vehicles')
@ApiBearerAuth()
@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @Post()
  @ApiOperation({ summary: 'Create vehicle' })
  @ApiResponse({ status: 201, type: VehicleResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid request body' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Vehicle model not found' })
  @ApiResponse({
    status: 409,
    description: 'Active vehicle identifier already exists',
  })
  create(
    @Body() createVehicleDto: CreateVehicleDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<VehicleResponseDto> {
    return this.vehiclesService.create(createVehicleDto, currentUser);
  }

  @Get()
  @ApiOperation({ summary: 'List active vehicles' })
  @ApiQuery({ name: 'license_plate', required: false })
  @ApiQuery({ name: 'model_id', required: false })
  @ApiQuery({ name: 'brand_id', required: false })
  @ApiQuery({ name: 'year', required: false, type: Number })
  @ApiResponse({ status: 200, type: VehicleResponseDto, isArray: true })
  @ApiResponse({ status: 400, description: 'Invalid query params' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAll(
    @Query('license_plate') license_plate?: string,
    @Query('model_id', new ParseUUIDPipe({ optional: true }))
    model_id?: string,
    @Query('brand_id', new ParseUUIDPipe({ optional: true }))
    brand_id?: string,
    @Query('year') year?: string,
  ): Promise<VehicleResponseDto[]> {
    return this.vehiclesService.findAll({
      license_plate,
      model_id,
      brand_id,
      year: this.parseOptionalYear(year),
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get active vehicle by id' })
  @ApiResponse({ status: 200, type: VehicleResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid vehicle id' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Vehicle not found' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<VehicleResponseDto> {
    return this.vehiclesService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update active vehicle' })
  @ApiResponse({ status: 200, type: VehicleResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid request body' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Vehicle or vehicle model not found' })
  @ApiResponse({
    status: 409,
    description: 'Active vehicle identifier already exists',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateVehicleDto: UpdateVehicleDto,
  ): Promise<VehicleResponseDto> {
    return this.vehiclesService.update(id, updateVehicleDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete active vehicle' })
  @ApiResponse({ status: 200, type: VehicleResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid vehicle id' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Vehicle not found' })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<VehicleResponseDto> {
    return this.vehiclesService.remove(id);
  }

  private parseOptionalYear(year?: string): number | undefined {
    if (year === undefined) {
      return undefined;
    }

    const parsedYear = Number(year);

    if (
      !Number.isInteger(parsedYear) ||
      parsedYear < MIN_VEHICLE_YEAR ||
      parsedYear > MAX_VEHICLE_YEAR
    ) {
      throw new BadRequestException('Invalid year query param');
    }

    return parsedYear;
  }
}
