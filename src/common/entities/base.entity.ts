import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export abstract class BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @CreateDateColumn({ name: 'created_at', type: 'datetime2' })
  created_at!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime2' })
  updated_at!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'datetime2', nullable: true })
  deleted_at!: Date | null;

  @Column({ name: 'created_by', type: 'uniqueidentifier', nullable: true })
  created_by!: string | null;
}
