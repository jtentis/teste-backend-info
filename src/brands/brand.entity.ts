import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../common/entities/base.entity';

@Entity('brands')
@Index('IX_brands_active_name', ['name'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
export class Brand extends BaseEntity {
  @Column({ type: 'nvarchar', length: 120 })
  name!: string;
}
