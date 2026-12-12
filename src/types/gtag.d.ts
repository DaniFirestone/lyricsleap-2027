
/**
 * Type definitions for Google Analytics gtag.js
 */

export type GTagEvent = {
  [key: string]: string | number | boolean | undefined;
};

declare global {
  interface Window {
    gtag: (
      command: 'config' | 'event' | 'js',
      targetId: string,
      config?: GTagEvent
    ) => void;
  }
}
