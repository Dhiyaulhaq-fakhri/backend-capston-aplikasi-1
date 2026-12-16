import sharp from 'sharp';
import { randomUUID } from 'crypto';
import { join } from 'path';
import { promises as fs } from 'fs';
import { isMinioEnabled, uploadToMinio } from './minio.helper.js';

export async function processAndSaveImage(
    file: Express.Multer.File,
    prefix: string = 'img',
    ): Promise<string> {
    // 1. Proses gambar dengan Sharp → buffer
    const webpBuffer = await sharp(file.buffer)
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 80, effort: 6 })
        .toBuffer();

    // 2. Pilih penyimpanan: MinIO atau lokal
    if (isMinioEnabled()) {
        // --- MODE MINIO ---
        return uploadToMinio(webpBuffer, prefix, 'image/webp');
    } else {
        // --- MODE LOKAL ---
        const uniqueName = `${prefix}_${randomUUID()}.webp`;
        const uploadPath = process.env.UPLOAD_DIR || join(process.cwd(), 'public', 'uploads');
        const filePath = join(uploadPath, uniqueName);

        await fs.mkdir(uploadPath, { recursive: true });
        await fs.writeFile(filePath, webpBuffer);

        const baseUrl = process.env.STORAGE_BASE_URL || '';
        return `${baseUrl}/uploads/${uniqueName}`;
    }
}