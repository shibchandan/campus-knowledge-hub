import fs from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import { uploadDirectory } from "../middleware/uploadMiddleware.js";

export function cloudinaryConfigured() {
  return Boolean(
    env.cloudinaryCloudName &&
      env.cloudinaryApiKey &&
      env.cloudinaryApiSecret
  );
}

export function cloudflareR2Configured() {
  return Boolean(
    env.r2Endpoint &&
      env.r2BucketName &&
      env.r2AccessKeyId &&
      env.r2SecretAccessKey &&
      env.r2PublicBaseUrl
  );
}

function createR2Client() {
  return new S3Client({
    region: "auto",
    endpoint: env.r2Endpoint,
    credentials: {
      accessKeyId: env.r2AccessKeyId,
      secretAccessKey: env.r2SecretAccessKey
    }
  });
}

function buildObjectKey(file) {
  const extension = path.extname(file.originalname || file.filename || "").toLowerCase();
  const cleanExt = extension && extension.length <= 10 ? extension : "";
  const datePrefix = new Date().toISOString().slice(0, 10);
  return `${env.r2Folder}/${datePrefix}/${randomUUID()}${cleanExt}`;
}

export async function generatePresignedUploadUrl({ originalName, mimeType }) {
  if (!cloudflareR2Configured()) {
    const err = new Error("Cloudflare R2 is not configured for presigned URLs.");
    err.statusCode = 500;
    throw err;
  }

  const extension = path.extname(originalName || "").toLowerCase();
  const cleanExt = extension && extension.length <= 10 ? extension : "";
  const datePrefix = new Date().toISOString().slice(0, 10);
  const objectKey = `${env.r2Folder}/${datePrefix}/${randomUUID()}${cleanExt}`;

  const client = createR2Client();
  const command = new PutObjectCommand({
    Bucket: env.r2BucketName,
    Key: objectKey,
    ContentType: mimeType
  });

  const presignedUrl = await getSignedUrl(client, command, { expiresIn: 900 }); // 15 mins
  const publicUrl = `${env.r2PublicBaseUrl.replace(/\/$/, "")}/${objectKey}`;

  return {
    presignedUrl,
    cloudObjectKey: objectKey,
    fileUrl: publicUrl
  };
}

export async function generatePresignedDownloadUrl(
  objectKey,
  { originalName = "", inline = false, expiresIn = 300 } = {}
) {
  if (!cloudflareR2Configured() || !objectKey) {
    return "";
  }

  const client = createR2Client();
  const safeName = path.basename(originalName || objectKey).replace(/["\r\n]/g, "");
  const command = new GetObjectCommand({
    Bucket: env.r2BucketName,
    Key: objectKey,
    ResponseContentDisposition: safeName
      ? `${inline ? "inline" : "attachment"}; filename="${safeName}"`
      : inline
        ? "inline"
        : "attachment"
  });

  return getSignedUrl(client, command, { expiresIn });
}

export async function storeUploadedFile(file) {
  if (!file) {
    return {
      storageProvider: "none",
      fileOriginalName: "",
      fileStoredName: "",
      fileMimeType: "",
      fileSize: 0,
      fileUrl: "",
      previewUrl: "",
      cloudObjectKey: ""
    };
  }

  if (cloudinaryConfigured()) {
    cloudinary.config({
      cloud_name: env.cloudinaryCloudName,
      api_key: env.cloudinaryApiKey,
      api_secret: env.cloudinaryApiSecret
    });

    const isVideo = file.mimetype?.startsWith("video/");
    const uploadResult = await cloudinary.uploader.upload(file.path, {
      resource_type: isVideo ? "video" : "auto",
      folder: "campus-knowledge-hub"
    });

    await fs.unlink(file.path).catch(() => {});

    return {
      storageProvider: "cloudinary",
      fileOriginalName: file.originalname,
      fileStoredName: file.filename,
      fileMimeType: file.mimetype,
      fileSize: file.size,
      fileUrl: uploadResult.secure_url || uploadResult.url,
      previewUrl: uploadResult.secure_url || uploadResult.url,
      cloudObjectKey: uploadResult.public_id
    };
  }

  if (!cloudflareR2Configured()) {
    if (env.enforceCloudStorage) {
      await fs.unlink(file.path).catch(() => {});
      const err = new Error("FATAL: Cloud storage is enforced but neither Cloudinary nor R2/S3 is fully configured.");
      err.statusCode = 500;
      throw err;
    }

    return {
      storageProvider: "local",
      fileOriginalName: file.originalname,
      fileStoredName: file.filename,
      fileMimeType: file.mimetype,
      fileSize: file.size,
      fileUrl: "",
      previewUrl: "",
      cloudObjectKey: ""
    };
  }

  const objectKey = buildObjectKey(file);
  const fileBuffer = await fs.readFile(file.path);
  const client = createR2Client();

  await client.send(
    new PutObjectCommand({
      Bucket: env.r2BucketName,
      Key: objectKey,
      Body: fileBuffer,
      ContentType: file.mimetype
    })
  );
  await fs.unlink(file.path).catch(() => {});
  const publicUrl = `${env.r2PublicBaseUrl.replace(/\/$/, "")}/${objectKey}`;

  return {
    storageProvider: "cloudflare-r2",
    fileOriginalName: file.originalname,
    fileStoredName: file.filename,
    fileMimeType: file.mimetype,
    fileSize: file.size,
    fileUrl: publicUrl,
    previewUrl: publicUrl,
    cloudObjectKey: objectKey
  };
}

export async function removeStoredFile(resource) {
  if (!resource?.fileStoredName && !resource?.cloudObjectKey) {
    return;
  }

  if (resource.storageProvider === "cloudinary" && cloudinaryConfigured()) {
    const publicId = resource.cloudObjectKey;
    if (!publicId) {
      return;
    }

    cloudinary.config({
      cloud_name: env.cloudinaryCloudName,
      api_key: env.cloudinaryApiKey,
      api_secret: env.cloudinaryApiSecret
    });

    const isVideo = resource.fileMimeType?.startsWith("video/");
    await cloudinary.uploader.destroy(publicId, {
      resource_type: isVideo ? "video" : "image"
    }).catch(() => {});
    return;
  }

  if (resource.storageProvider === "cloudflare-r2" && cloudflareR2Configured()) {
    const objectKey = resource.cloudObjectKey;
    if (!objectKey) {
      return;
    }

    const client = createR2Client();
    await client
      .send(
        new DeleteObjectCommand({
          Bucket: env.r2BucketName,
          Key: objectKey
        })
      )
      .catch(() => {});
    return;
  }

  const filePath = path.resolve(uploadDirectory, resource.fileStoredName);
  await fs.unlink(filePath).catch(() => {});
}
