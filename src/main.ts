import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ValidationPipe } from '@nestjs/common';
import { join } from 'path';
import { NestExpressApplication } from '@nestjs/platform-express'; // <-- Tambahkan import ini
import { readdirSync, existsSync } from 'fs';

async function bootstrap() {
  // Ubah tipe aplikasi menjadi NestExpressApplication
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  
  // Izinkan request dari Flutter Web
  app.enableCors({
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  });

  // 1. Daftarkan folder public sebagai aset statis
  app.useStaticAssets(join(process.cwd(), 'public'), {
    prefix: '/', // URL gambar akan menjadi http://localhost:3000/uploads/namafile.webp
  });

  // (Opsional) Global prefix untuk API
  // app.setGlobalPrefix('api'); 

  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true }),
  );
  
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
