// HTTPS preview of a built dist/, for the manual review on a phone (docs/a11y/MANUAL_REVIEW_SCRIPT.md).
// The app verifies every data file with crypto.subtle, which a browser offers only over HTTPS or on
// localhost, so `vite preview --host` alone cannot show the data on another device. The certificate is
// made by the reviewer and kept outside the repository; nothing here is used by a build or by CI.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { env } from 'node:process';
import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config.ts';

const dir = env.AGRINEXUS_REVIEW_CERT_DIR;
if (!dir) throw new Error('Set AGRINEXUS_REVIEW_CERT_DIR to the folder holding key.pem and cert.pem.');

export default mergeConfig(
  base,
  defineConfig({
    preview: { https: { key: readFileSync(join(dir, 'key.pem')), cert: readFileSync(join(dir, 'cert.pem')) } },
  }),
);
