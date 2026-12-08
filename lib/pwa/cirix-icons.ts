/**
 * Added to the Cirix app's icon URLs. Raise it when the artwork changes, so
 * phones and caches fetch the new icons instead of keeping the old ones.
 */
export const APP_ICON_VERSION = "2";

export const cirixIconUrl = (path: string): string => `${path}?v=${APP_ICON_VERSION}`;
