// Ambient TypeScript declarations for Supabase Edge Functions running on Deno
// when checked by standard Node/TypeScript tooling without the Deno language server.
declare module "jsr:@supabase/functions-js/edge-runtime.d.ts" {}

declare namespace Deno {
  interface ServeHandlerInfo {
    readonly remoteAddr: {
      readonly transport: "tcp" | "udp";
      readonly hostname: string;
      readonly port: number;
    };
    completed: Promise<void>;
  }

  type ServeHandler = (
    req: Request,
    info: ServeHandlerInfo,
  ) => Response | Promise<Response>;

  interface ServeTcpOptions {
    port?: number;
    hostname?: string;
    signal?: AbortSignal;
    onListen?: (localAddr: {
      transport: "tcp";
      hostname: string;
      port: number;
    }) => void;
    onError?: (error: unknown) => Response | Promise<Response>;
  }

  interface HttpServer {
    finished: Promise<void>;
    shutdown(): Promise<void>;
    ref(): void;
    unref(): void;
  }

  const env: {
    get(key: string): string | undefined;
    toObject(): Record<string, string>;
  };

  function serve(handler: ServeHandler): HttpServer;
  function serve(options: ServeTcpOptions, handler: ServeHandler): HttpServer;
}
