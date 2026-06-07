import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { CreateVehicleModelDto } from './dto/create-vehicle-model.dto';
import { UpdateVehicleModelDto } from './dto/update-vehicle-model.dto';
import { VehicleModelResponseDto } from './dto/vehicle-model-response.dto';
import { VehicleModelsService } from './vehicle-models.service';

@ApiTags('Vehicle Models')
@ApiBearerAuth()
@Controller('vehicle-models')
export class VehicleModelsController {
  constructor(private readonly vehicleModelsService: VehicleModelsService) {}

  @Post()
  @ApiOperation({ summary: 'Create vehicle model' })
  @ApiResponse({ status: 201, type: VehicleModelResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid request body' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Brand not found' })
  @ApiResponse({
    status: 409,
    description: 'Active vehicle model name already exists for this brand',
  })
  create(
    @Body() createVehicleModelDto: CreateVehicleModelDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<VehicleModelResponseDto> {
    return this.vehicleModelsService.create(createVehicleModelDto, currentUser);
  }

  @Get()
  @ApiOperation({ summary: 'List active vehicle models' })
  @ApiResponse({ status: 200, type: VehicleModelResponseDto, isArray: true })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAll(): Promise<VehicleModelResponseDto[]> {
    return this.vehicleModelsService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get active vehicle model by id' })
  @ApiResponse({ status: 200, type: VehicleModelResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid vehicle model id' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Vehicle model not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<VehicleModelResponseDto> {
    return this.vehicleModelsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update active vehicle model' })
  @ApiResponse({ status: 200, type: VehicleModelResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid request body' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Vehicle model or brand not found' })
  @ApiResponse({
    status: 409,
    description: 'Active vehicle model name already exists for this brand',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateVehicleModelDto: UpdateVehicleModelDto,
  ): Promise<VehicleModelResponseDto> {
    return this.vehicleModelsService.update(id, updateVehicleModelDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete active vehicle model' })
  @ApiResponse({ status: 200, type: VehicleModelResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid vehicle model id' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Vehicle model not found' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<VehicleModelResponseDto> {
    return this.vehicleModelsService.remove(id);
  }
}
