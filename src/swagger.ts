import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

export function createSwaggerDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Aivacol Fleet Management API')
    .addBearerAuth()
    .addTag('Auth')
    .addTag('Users')
    .addTag('Brands')
    .addTag('Vehicle Models')
    .addTag('Vehicles')
    .addTag('Health')
    .build();

  return SwaggerModule.createDocument(app, config);
}
