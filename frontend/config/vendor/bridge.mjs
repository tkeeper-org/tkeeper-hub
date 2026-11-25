if (typeof document === 'undefined') importScripts('/assets/hub-lockdown.js', '/assets/hub-vendor.js');

export const vendor = globalThis.__hubVendor;

if (!vendor) throw new Error('The protected runtime did not initialize.');
