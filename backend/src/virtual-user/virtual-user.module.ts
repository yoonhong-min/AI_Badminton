import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VirtualUser } from './virtual-user.entity';
import { VirtualUserService } from './virtual-user.service';

@Module({
  imports: [TypeOrmModule.forFeature([VirtualUser])],
  providers: [VirtualUserService],
  exports: [VirtualUserService],
})
export class VirtualUserModule {}
