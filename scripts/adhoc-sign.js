/**
 * adhoc-sign.js
 *
 * electron-builder "afterPack" hook: signs the macOS app bundle ad hoc.
 *
 * Without a "Developer ID" certificate electron-builder skips code signing. The bundle then
 * only carries the linker signature of the Electron binary, which does not cover the bundle
 * resources. macOS treats such an app as damaged once it has been downloaded.
 *
 * An ad-hoc signature makes the bundle valid, but it is not notarized: users still have to
 * allow the app once in System Settings. If a certificate is configured, electron-builder
 * signs after this hook and replaces the ad-hoc signature.
 */

const path = require('path');
const { execFileSync } = require('child_process');

module.exports = async function adhocSign(context) {
  if (context.electronPlatformName !== 'darwin') return;

  // Intermediate builds of the universal app: they are merged first, and the merge requires
  // identical resources in both. The merged app triggers this hook again.
  if (context.appOutDir.endsWith('-temp')) return;

  const appPath = path.join(
    context.appOutDir,
    `${context.packager.appInfo.productFilename}.app`
  );

  console.log(`  • ad-hoc signing  app=${appPath}`);
  // codesign rejects bundles with Finder metadata or resource forks, e.g. from synced folders.
  execFileSync(
    'codesign',
    ['--force', '--deep', '--strip-disallowed-xattrs', '--sign', '-', appPath],
    { stdio: 'inherit' }
  );
  execFileSync('codesign', ['--verify', '--deep', '--strict', appPath], { stdio: 'inherit' });
};
