import "server-only";

import nodemailer from "nodemailer";
import { getServerEnv } from "@/config/env.server";
import { ConfigurationError } from "@/utils/errors";

export interface EmailMessagePayload {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
  readonly unsubscribeUrl?: string;
}

export interface EmailDeliveryResult {
  readonly messageId: string;
}

export interface EmailTransport {
  readonly transportId: string;
  isConfigured(): boolean;
  sendMail(payload: EmailMessagePayload): Promise<EmailDeliveryResult>;
}

/**
 * Production transactional SMTP transport backed by `nodemailer` reading
 * credentials strictly from server-only environment configuration.
 */
export class NodemailerSmtpProvider implements EmailTransport {
  public readonly transportId = "nodemailer-smtp";

  public isConfigured(): boolean {
    const env = getServerEnv();
    return Boolean(
      env.SMTP_HOST &&
      env.SMTP_PORT &&
      env.SMTP_USER &&
      env.SMTP_PASS &&
      env.SMTP_FROM_EMAIL,
    );
  }

  public async sendMail(payload: EmailMessagePayload): Promise<EmailDeliveryResult> {
    const env = getServerEnv();
    if (!this.isConfigured()) {
      throw new ConfigurationError(
        "Transactional SMTP environment variables are not fully configured.",
      );
    }

    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE ?? false,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });

    const fromDisplay = env.SMTP_FROM_NAME
      ? `${env.SMTP_FROM_NAME} <${env.SMTP_FROM_EMAIL}>`
      : env.SMTP_FROM_EMAIL!;

    const headers: Record<string, string> = {};
    if (payload.unsubscribeUrl) {
      headers["List-Unsubscribe"] = `<${payload.unsubscribeUrl}>`;
      headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
    }

    const info = await transporter.sendMail({
      from: fromDisplay,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
      headers,
    });

    return {
      messageId: info.messageId || `smtp-${Date.now()}`,
    };
  }
}
