import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';

let s3Client: S3Client | null = null;

function getS3Client(): S3Client | null {
    // Jika MINIO_ENDPOINT tidak ada, berarti pakai lokal
    if (!process.env.MINIO_ENDPOINT) return null;

    if (!s3Client) {
        s3Client = new S3Client({
        endpoint: `http://${process.env.MINIO_ENDPOINT}:${process.env.MINIO_PORT}`,
        region: 'us-east-1',
        credentials: {
            accessKeyId: process.env.MINIO_ACCESS_KEY!,
            secretAccessKey: process.env.MINIO_SECRET_KEY!,
        },
        forcePathStyle: true,
        });
    }
    return s3Client;
    }

    export function isMinioEnabled(): boolean {
    return !!process.env.MINIO_ENDPOINT;
    }

    export async function uploadToMinio(
    buffer: Buffer,
    prefix: string = 'img',
    contentType: string = 'image/webp',
    ): Promise<string> {
    const client = getS3Client();
    if (!client) {
        throw new Error('MinIO tidak dikonfigurasi (MINIO_ENDPOINT kosong)');
    }

    const key = `${prefix}_${randomUUID()}.webp`;
    const bucket = process.env.MINIO_BUCKET!;

    await client.send(
        new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
        }),
    );

    const baseUrl = `http://${process.env.MINIO_ENDPOINT}:${process.env.MINIO_PORT}`;
    return `${baseUrl}/${bucket}/${key}`;
}