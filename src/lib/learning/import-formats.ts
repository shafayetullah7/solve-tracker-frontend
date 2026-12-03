/** Practice study-guide imports accept structured portable JSON v1 only. */
export const importFormat = { Json: "json" } as const;
export type ImportFormat = (typeof importFormat)[keyof typeof importFormat];
