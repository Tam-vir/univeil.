import { createHash, randomBytes } from "node:crypto";
import { password } from "bun";
import { createTransport } from "nodemailer";
import { API_ERROR_CODES } from "@univeil/shared-types";
import { env } from "../../config/env";
import { ApiError } from "../../lib/api-error";

export function hashPassword(plainTextPassword: string): Promise<string> {
  return password.hash(plainTextPassword, { algorithm: "argon2id" });
}

export function verifyPassword(
  plainTextPassword: string,
  passwordHash: string,
): Promise<boolean> {
  return password.verify(plainTextPassword, passwordHash, "argon2id");
}

export const sessionLifetimeSeconds = 30 * 24 * 60 * 60;
export const sessionLifetimeMs = sessionLifetimeSeconds * 1000;
export const emailVerificationLifetimeMs = 24 * 60 * 60 * 1000;

export function createOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function getSmtpConfig() {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASSWORD || !env.EMAIL_FROM) {
    throw new ApiError(
      503,
      API_ERROR_CODES.EMAIL_DELIVERY_UNAVAILABLE,
      "SMTP email delivery is not configured.",
    );
  }

  return {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    user: env.SMTP_USER,
    password: env.SMTP_PASSWORD,
    from: env.EMAIL_FROM,
  };
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character]!;
  });
}

export async function sendVerificationEmail(
  email: string,
  name: string,
  token: string,
): Promise<void> {
  const { host, port, secure, user, password: smtpPassword, from } = getSmtpConfig();

  const verificationUrl = new URL("/verify-email", env.APP_URL);
  verificationUrl.searchParams.set("token", token);
  const safeName = escapeHtml(name);
  const transporter = createTransport({
    host,
    port,
    secure,
    requireTLS: !secure,
    auth: { user, pass: smtpPassword },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  try {
    await transporter.sendMail({
      from,
      to: email,
      subject: "Verify your Univeil email",
      html: `<p>Hi ${safeName},</p><p>Verify your email address to activate your Univeil account.</p><p><a href="${verificationUrl.toString()}">Verify email</a></p><p>This link expires in 24 hours.</p>`,
      text: `Hi ${name}, verify your email address to activate your Univeil account: ${verificationUrl.toString()}\n\nThis link expires in 24 hours.`,
    });
  } catch (error) {
    console.error("SMTP email delivery failed.", {
      message: error instanceof Error ? error.message : "Unknown network error.",
    });
    throw new ApiError(
      503,
      API_ERROR_CODES.EMAIL_DELIVERY_FAILED,
      "Could not send the verification email. Please try again.",
    );
  } finally {
    transporter.close();
  }
}
