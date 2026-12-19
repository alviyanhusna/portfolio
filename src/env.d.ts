/// <reference types="astro/client" />

declare module 'node:dns/promises' {
  export function lookup(
    hostname: string,
    options: { all: true; verbatim?: boolean }
  ): Promise<Array<{ address: string; family: number }>>;
}

declare module 'node:net' {
  export function isIP(input: string): number;
}
