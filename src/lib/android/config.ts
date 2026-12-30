/**
 * Settings for the Google Play app (a Trusted Web Activity that opens speakeng.fun).
 *
 * ANDROID_PACKAGE_NAME: the app's package id, fixed once the app is on Play.
 * ANDROID_CERT_SHA256: comma-separated SHA-256 fingerprints of the signing certificates.
 *   Add BOTH the upload key (from PWABuilder's signing info) and the app signing key
 *   (Play Console > Test and release > App integrity). Without them the app shows a browser bar.
 */
export const DEFAULT_ANDROID_PACKAGE = "fun.speakeng.app";

export function androidPackageName(): string {
  return (process.env.ANDROID_PACKAGE_NAME || DEFAULT_ANDROID_PACKAGE).trim();
}

const FINGERPRINT = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

export function androidCertFingerprints(): string[] {
  return (process.env.ANDROID_CERT_SHA256 || "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => FINGERPRINT.test(s));
}

/** Digital Asset Links statement that lets the Play app open the site full screen. */
export function assetLinks() {
  const fingerprints = androidCertFingerprints();
  if (fingerprints.length === 0) return [];
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: androidPackageName(),
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ];
}
