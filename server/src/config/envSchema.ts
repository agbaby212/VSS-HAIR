import { z } from "zod";

export const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
  DATABASE_URL: z.string().url(),
  DATABASE_SSL: z.stringbool().default(false),
  CORS_ORIGINS: z.string().default("http://localhost:5173"),
  JWT_SECRET: z.string().min(32),
  WHATSAPP_NUMBER: z.string().regex(/^\d{7,15}$/),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
}).superRefine((env, context) => {
  const uploadSettings = [env.CLOUDINARY_CLOUD_NAME, env.CLOUDINARY_API_KEY, env.CLOUDINARY_API_SECRET];
  if (uploadSettings.some(Boolean) && uploadSettings.some((value) => !value)) {
    context.addIssue({ code: "custom", message: "Set all three Cloudinary variables to enable uploads." });
  }
});
