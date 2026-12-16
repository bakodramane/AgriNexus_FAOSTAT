export interface ProductionPackage {
  name: string;
  version: string;
  licence: string | null;
  text: string;
}
export const NOTICES_FILE: string;
export const ALLOWED_LICENCES: readonly string[];
export const BUNDLER_PACKAGES: readonly string[];
export function isAllowed(expression: string | null | undefined): boolean;
export function productionPackages(root?: string): ProductionPackage[];
export function renderNotices(packages: readonly ProductionPackage[]): string;
export function noticeProblems(text: string, packages: readonly ProductionPackage[]): string[];
