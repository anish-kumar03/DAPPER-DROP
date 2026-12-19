import "server-only";

export interface WebPushPayload {
  readonly endpoint: string;
  readonly p256dhKey: string;
  readonly authKey: string;
  readonly title: string;
  readonly body: string;
  readonly targetUrl: string;
}

export interface PushNotificationProvider {
  readonly providerId: string;
  isConfigured(): boolean;
  sendPush(payload: WebPushPayload): Promise<{ delivered: boolean }>;
}

/**
 * Future Web Push delivery contract placeholder. Returns unconfigured safely
 * until VAPID credentials are provisioned in a future phase.
 */
export class NoopFuturePushProvider implements PushNotificationProvider {
  public readonly providerId = "web-push-unconfigured";

  public isConfigured(): boolean {
    return false;
  }

  public async sendPush(_payload: WebPushPayload): Promise<{ delivered: boolean }> {
    return { delivered: false };
  }
}
