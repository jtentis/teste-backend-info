import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { Brand } from '../brands/brand.entity';
import { BaseEntity } from '../common/entities/base.entity';

@Entity('models')
@Index('IX_models_active_brand_name', ['brand_id', 'name'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
export class VehicleModel extends BaseEntity {
  @Column({ type: 'nvarchar', length: 120 })
  name!: string;

  @Column({ name: 'brand_id', type: 'uniqueidentifier' })
  brand_id!: string;

  @ManyToOne(() => Brand, { nullable: false })
  @JoinColumn({ name: 'brand_id' })
  brand!: Brand;
}
