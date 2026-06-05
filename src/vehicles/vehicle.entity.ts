import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { BaseEntity } from '../common/entities/base.entity';
import { VehicleModel } from '../vehicle-models/vehicle-model.entity';

@Entity('vehicles')
@Index('IX_vehicles_active_license_plate', ['license_plate'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
@Index('IX_vehicles_active_chassis', ['chassis'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
@Index('IX_vehicles_active_renavam', ['renavam'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
export class Vehicle extends BaseEntity {
  @Column({ type: 'nvarchar', length: 20 })
  license_plate!: string;

  @Column({ type: 'nvarchar', length: 50 })
  chassis!: string;

  @Column({ type: 'nvarchar', length: 20 })
  renavam!: string;

  @Column({ type: 'int' })
  year!: number;

  @Column({ name: 'model_id', type: 'uniqueidentifier' })
  model_id!: string;

  @ManyToOne(() => VehicleModel, { nullable: false })
  @JoinColumn({ name: 'model_id' })
  model!: VehicleModel;
}
