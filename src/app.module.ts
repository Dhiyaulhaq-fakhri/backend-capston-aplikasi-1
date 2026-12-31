import { MiddlewareConsumer, Module, RequestMethod } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from './users/users.module.js';
import { LoggerMiddleware } from './common/logger/logger.middleware.js';
import { AuthModule } from './auth/auth.module.js';
import { FarmersModule } from './farmers/farmers.module.js';
import { LivestockModule } from './livestock/livestock.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { ReviewsModule } from './reviews/reviews.module.js';
import { ChatsModule } from './chats/chats.module.js';
import { InvestmentsModule } from './investments/investments.module.js';
import { SavingsModule } from './savings/savings.module.js';
import { IslamicseventsModule } from './islamicsevents/islamicsevents.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { ScheduleModule } from '@nestjs/schedule';
import { PaymentModule } from './payments/payments.module.js';
import { ShipmentsModule } from './shipments/shipments.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ 
      isGlobal: true, 
      envFilePath: process.env.ENV_FILE || '.env',
    }),

    ScheduleModule.forRoot(),
    
    // TypeOrmModule
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        type: 'postgres',
        host: cfg.getOrThrow<string>('DB_HOST'),
        port: cfg.getOrThrow<number>('DB_PORT'),
        username: cfg.getOrThrow<string>('DB_USER'),
        password: cfg.getOrThrow<string>('DB_PASS'),
        database: cfg.getOrThrow<string>('DB_NAME'),
        autoLoadEntities: true,
        synchronize: true, // HANYA development!
      }),
    }),
    
    UsersModule,
    AuthModule,
    FarmersModule,
    LivestockModule,
    OrdersModule,
    ReviewsModule,
    ChatsModule,
    InvestmentsModule,
    SavingsModule,
    IslamicseventsModule,
    NotificationsModule,
    PaymentModule,
    ShipmentsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(LoggerMiddleware)
      .forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}