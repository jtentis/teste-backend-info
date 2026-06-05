import { Column, Entity, Index } from 'typeorm';

import { BaseEntity } from '../common/entities/base.entity';

@Entity('users')
@Index('IX_users_active_email', ['email'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
@Index('IX_users_active_nickname', ['nickname'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
export class User extends BaseEntity {
  @Column({ type: 'nvarchar', length: 80 })
  nickname!: string;

  @Column({ type: 'nvarchar', length: 150 })
  name!: string;

  @Column({ type: 'nvarchar', length: 255 })
  email!: string;

  @Column({ type: 'nvarchar', length: 255 })
  password_hash!: string;
}
