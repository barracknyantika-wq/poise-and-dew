import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Guards for the Android project and its CI (task 2.1). Nothing here needs a JDK.
const repo = resolve(__dirname, '../../..');
const read = (p: string) => readFileSync(resolve(repo, p), 'utf8');

const gradle = read('apps/member/android/app/build.gradle');
const res = 'apps/member/android/app/src/main/res';
const android = read('.github/workflows/android.yml');
const uploadKey = read('.github/workflows/create-upload-key.yml');
const ci = read('.github/workflows/ci.yml');

describe('Android project', () => {
  it('keeps the application id and SDK levels', () => {
    expect(gradle).toContain('applicationId "ke.co.poiseanddew.app"');
    const vars = read('apps/member/android/variables.gradle');
    expect(vars).toMatch(/minSdkVersion = 26/);
    expect(vars).toMatch(/targetSdkVersion = 37/);
    expect(read(`${res}/values/strings.xml`)).toContain(
      '<string name="app_name">Poise and Dew</string>',
    );
  });

  it('reads signing values from environment variables only', () => {
    for (const name of [
      'ANDROID_KEYSTORE_PATH',
      'ANDROID_KEYSTORE_PASSWORD',
      'ANDROID_KEY_ALIAS',
      'ANDROID_KEY_PASSWORD',
    ]) {
      expect(gradle).toContain(`System.getenv('${name}')`);
    }
    // No literal passwords or keystore paths.
    expect(gradle).not.toMatch(/(storePassword|keyPassword|keyAlias)\s+['"]/);
    expect(gradle).not.toMatch(/storeFile\s+file\(['"]/);
    expect(gradle).toContain('signingConfig signingConfigs.release');
    expect(gradle).toMatch(/if \(hasUploadKey\)/);
  });

  it('takes versionCode and versionName from CI', () => {
    expect(gradle).toContain("System.getenv('VERSION_CODE')");
    expect(gradle).toContain("System.getenv('VERSION_NAME')");
    expect(gradle).toContain('versionCode appVersionCode');
  });

  it('uses the dewdrop adaptive icon on blush, with no default Capacitor PNGs', () => {
    for (const f of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
      const xml = read(`${res}/mipmap-anydpi-v26/${f}`);
      expect(xml).toContain('@drawable/ic_launcher_foreground');
      expect(xml).toContain('@drawable/ic_launcher_monochrome');
    }
    const fg = read(`${res}/drawable/ic_launcher_foreground.xml`);
    expect(fg).toContain('M44 3 C44 3 84 50 84 73 A40 38 0 0 1 4 73 C4 50 44 3 44 3 Z');
    expect(read(`${res}/values/ic_launcher_background.xml`)).toContain('#FBF1EE');
    expect(existsSync(resolve(repo, `${res}/mipmap-hdpi/ic_launcher.png`))).toBe(false);
    expect(read(`${res}/values/styles.xml`)).toContain('@drawable/splash_drop');
  });

  it('git-ignores keystores, local.properties, google-services.json and env files', () => {
    const ignore = read('.gitignore').split(/\r?\n/);
    for (const rule of [
      '*.jks',
      '*.keystore',
      'local.properties',
      'google-services.json',
      '.env',
      '.env.*',
      '/prototype/',
    ]) {
      expect(ignore).toContain(rule);
    }
  });
});

describe('Android workflows', () => {
  const all = [android, uploadKey, ci];

  it('pins every action to a full commit SHA', () => {
    for (const wf of all) {
      for (const [, ref] of wf.matchAll(/uses:\s+\S+@(\S+)/g)) {
        expect(ref).toMatch(/^[0-9a-f]{40}$/);
      }
    }
  });

  it('grants read-only contents permission on every job', () => {
    for (const wf of all) {
      const jobs = wf.split(/\njobs:\n/)[1] ?? '';
      const jobCount = (jobs.match(/^ {2}[a-z-]+:$/gm) ?? []).length;
      const permCount = (jobs.match(/^ {4}permissions:\n {6}contents: read$/gm) ?? []).length;
      expect(jobCount).toBeGreaterThan(0);
      expect(permCount).toBe(jobCount);
      expect(wf).not.toMatch(/: write/);
    }
  });

  it('never echoes a secret', () => {
    const secretNames =
      /VITE_SUPABASE_URL|VITE_SUPABASE_ANON_KEY|GOOGLE_SERVICES_JSON_BASE64|ANDROID_KEYSTORE_PASSWORD|ANDROID_KEY_ALIAS|ANDROID_KEY_PASSWORD|ANDROID_KEYSTORE_BASE64/;
    for (const wf of all) {
      for (const line of wf.split('\n')) {
        if (/\becho\b|\bcat\b/.test(line) && line.includes('$')) {
          // A message may name a secret, but never expand one.
          expect(line).not.toMatch(new RegExp(`\\$\\{?(${secretNames.source})`));
          expect(line).not.toMatch(/\$\{\{\s*secrets\./);
        }
      }
    }
  });

  it('skips the release AAB with a notice when signing secrets are missing', () => {
    expect(android).toContain('::notice::Release AAB skipped: signing secrets are missing');
    const releaseJob = android.split('\n  release:\n')[1] ?? '';
    const steps = releaseJob.split(/\n {6}- /).slice(2); // after the secret check
    expect(steps.length).toBeGreaterThan(5);
    for (const step of steps) {
      const always = step.includes('if: always()');
      expect(always || step.includes("if: steps.signing.outputs.ready == 'true'")).toBe(true);
    }
  });

  it('keeps artifacts for the agreed time', () => {
    expect(android).toMatch(/app-debug\.apk\n\s+retention-days: 14/);
    expect(uploadKey).toMatch(/upload-keystore\.jks\n\s+retention-days: 1/);
  });

  it('prints only the certificate fingerprints when creating the upload key', () => {
    expect(uploadKey).toMatch(/workflow_dispatch:\s*\n\s*\npermissions/);
    expect(uploadKey).toContain('-storepass:env ANDROID_KEYSTORE_PASSWORD');
    expect(uploadKey).toContain("grep -E '^[[:space:]]*SHA(1|256):'");
    expect(uploadKey).toContain('> /dev/null 2>&1');
  });
});
