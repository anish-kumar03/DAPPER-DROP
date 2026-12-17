import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// Next.js enforces server-only imports during RSC/client bundling;
// Vitest runs outside the react-server export condition.
vi.mock("server-only", () => ({}));
