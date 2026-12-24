// Runs the Gradle wrapper in ./android with the right script for the OS.
// Needs a JDK (21). Locally this laptop has none, so the debug APK is built in CI.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const androidDir = fileURLToPath(new URL('../android', import.meta.url));
const isWindows = process.platform === 'win32';
const result = spawnSync(isWindows ? 'gradlew.bat' : './gradlew', process.argv.slice(2), {
  cwd: androidDir,
  stdio: 'inherit',
  shell: isWindows,
});
process.exit(result.status ?? 1);
