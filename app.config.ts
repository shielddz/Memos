import { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Android's versionCode, worked out from "version" in app.json so a release only needs
 * the version bumped: major * 10000 + minor * 100 + patch, so 1.2.3 becomes 10203.
 * It always goes up when the version does, which Android needs to install an update.
 */
export function versionCodeFor(version: string): number {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!m) throw new Error(`app.json "version" must look like 1.2.3, got "${version}"`);
  const [major, minor, patch] = m.slice(1).map(Number);
  if (minor > 99 || patch > 99) {
    throw new Error(`app.json "version" ${version}: minor and patch must be 99 or less to fit the Android versionCode`);
  }
  return major * 10000 + minor * 100 + patch;
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? "Memos",
  slug: config.slug ?? "phone-memos",
  android: { ...config.android, versionCode: versionCodeFor(config.version ?? "") },
});
