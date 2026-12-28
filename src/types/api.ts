export interface ApiSuccessResponse<TData> {
  readonly ok: true;
  readonly data: TData;
}

export interface ApiErrorDetail {
  readonly field?: string;
  readonly message: string;
}

export interface ApiErrorPayload {
  readonly code: string;
  readonly message: string;
  readonly statusCode: number;
  readonly details?: readonly ApiErrorDetail[];
}

export interface ApiErrorResponse {
  readonly ok: false;
  readonly error: ApiErrorPayload;
}
