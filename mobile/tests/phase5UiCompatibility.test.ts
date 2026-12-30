/* eslint-disable @typescript-eslint/no-var-requires */
declare const require: (id: string) => unknown;
declare const process: {
  cwd: () => string;
  env: Record<string, string | undefined>;
  exit: (code: number) => void;
};

const fs = require('fs') as {
  readFileSync: (filePath: string, encoding: string) => string;
  readdirSync: (dirPath: string) => string[];
  existsSync: (filePath: string) => boolean;
};
const path = require('path') as {
  resolve: (...segments: string[]) => string;
  join: (...segments: string[]) => string;
};
const Module = require('module') as {
  _load: (request: string, parent: unknown, isMain: boolean) => unknown;
};

let currentPlatformOs: 'ios' | 'android' = 'ios';
const origLoad = Module._load;
Module._load = function patchedLoad(
  request: string,
  parent: unknown,
  isMain: boolean
): unknown {
  if (request === 'react-native') {
    return {
      Platform: {
        get OS() {
          return currentPlatformOs;
        },
      },
    };
  }
  return origLoad(request, parent, isMain);
};

const assert = require('assert') as {
  strictEqual: (actual: unknown, expected: unknown, msg?: string) => void;
  ok: (value: unknown, msg?: string) => void;
};

const {
  UI_COLORS,
  UI_SPACING,
  UI_LAYOUT,
  getResponsivePadding,
  getResponsiveColumns,
  getKeyboardAvoidingBehavior,
} = require('../src/components/ui/tokens') as typeof import('../src/components/ui/tokens');
const { THEME } = require('../src/constants/theme') as typeof import('../src/constants/theme');

const ROOT = process.cwd();
const SCREENS_DIR = path.resolve(ROOT, 'src/screens');
const readFile = (rel: string): string =>
  fs.readFileSync(path.resolve(ROOT, rel), 'utf8');

const getActiveScreenFiles = (): string[] =>
  fs
    .readdirSync(SCREENS_DIR)
    .filter((f) => f.endsWith('.tsx') && f !== 'DashboardScreen.tsx')
    .sort();

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL: ${name}`, err);
  }
}

async function main() {
  await runTest(
    'Batch B: Consolidated design tokens preserve AutoCare 360 brand palette and THEME bridge',
    () => {
      assert.strictEqual(UI_COLORS.primary, '#0056A2');
      assert.strictEqual(UI_COLORS.success, '#50B748');
      assert.strictEqual(UI_COLORS.accent, '#00B4EB');
      assert.strictEqual(THEME.colors.primary, UI_COLORS.primary);
      assert.strictEqual(THEME.colors.green, UI_COLORS.success);
      assert.strictEqual(THEME.colors.cyan, UI_COLORS.accent);
      assert.ok(UI_SPACING.minTouchSize >= 44, 'Minimum touch target must be >= 44pt');
      assert.ok(UI_LAYOUT.authCardMaxWidth >= 420 && UI_LAYOUT.authCardMaxWidth <= 520);
    }
  );

  await runTest(
    'Batch C: Responsive padding and grid columns adapt cleanly across 320dp, 360dp, 375dp, 390dp, 412dp, 430dp, and tablet widths',
    () => {
      assert.strictEqual(getResponsivePadding(320), 12);
      assert.strictEqual(getResponsivePadding(359), 12);
      assert.strictEqual(getResponsivePadding(360), 16);
      assert.strictEqual(getResponsivePadding(375), 16);
      assert.strictEqual(getResponsivePadding(390), 16);
      assert.strictEqual(getResponsivePadding(393), 16);
      assert.strictEqual(getResponsivePadding(412), 16);
      assert.strictEqual(getResponsivePadding(430), 16);
      assert.strictEqual(getResponsivePadding(768), 24);
      assert.strictEqual(getResponsivePadding(1024), 24);

      assert.strictEqual(getResponsiveColumns(320, 2), 1);
      assert.strictEqual(getResponsiveColumns(360, 2), 2);
      assert.strictEqual(getResponsiveColumns(390, 2), 2);
      assert.strictEqual(getResponsiveColumns(430, 2), 2);
      assert.strictEqual(getResponsiveColumns(768, 2), 3);
    }
  );

  await runTest(
    'Batch D: getKeyboardAvoidingBehavior returns padding on iOS and height on Android + app.json enables resize mode',
    () => {
      currentPlatformOs = 'ios';
      assert.strictEqual(getKeyboardAvoidingBehavior(), 'padding');
      currentPlatformOs = 'android';
      assert.strictEqual(getKeyboardAvoidingBehavior(), 'height');
      currentPlatformOs = 'ios';

      const appJson = JSON.parse(readFile('app.json')) as {
        expo: {
          userInterfaceStyle: string;
          android: { softwareKeyboardLayoutMode?: string; permissions: string[] };
        };
      };
      assert.strictEqual(appJson.expo.userInterfaceStyle, 'light');
      assert.strictEqual(appJson.expo.android.softwareKeyboardLayoutMode, 'resize');
      assert.ok(appJson.expo.android.permissions.includes('android.permission.CAMERA'));
    }
  );

  await runTest(
    'Batch C: Zero active screens rely on non-reactive Dimensions.get() or built-in react-native SafeAreaView',
    () => {
      const activeScreens = getActiveScreenFiles();
      assert.ok(activeScreens.length >= 72, `Expected >=72 active screens, found ${activeScreens.length}`);

      const staticDimScreens: string[] = [];
      const legacySafeAreaScreens: string[] = [];

      for (const file of activeScreens) {
        const src = fs.readFileSync(path.join(SCREENS_DIR, file), 'utf8');
        if (/Dimensions\.get\s*\(/.test(src)) {
          staticDimScreens.push(file);
        }
        const hasSafeArea = src.includes('SafeAreaView');
        const usesContext = src.includes("from 'react-native-safe-area-context'");
        if (hasSafeArea && !usesContext) {
          legacySafeAreaScreens.push(file);
        }
      }

      assert.strictEqual(
        staticDimScreens.length,
        0,
        `Active screens using non-reactive Dimensions.get(): ${staticDimScreens.join(', ')}`
      );
      assert.strictEqual(
        legacySafeAreaScreens.length,
        0,
        `Active screens using built-in react-native SafeAreaView: ${legacySafeAreaScreens.join(', ')}`
      );

      const appSrc = readFile('App.tsx');
      assert.ok(
        appSrc.includes("import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'"),
        'App.tsx root loading/pending/unsupported gates must use SafeAreaView from react-native-safe-area-context'
      );
    }
  );

  await runTest(
    'Batch D: Zero active screens use undefined Android KAV behavior or omit keyboardShouldPersistTaps on TextInput screens',
    () => {
      const activeScreens = getActiveScreenFiles();
      const badKav: string[] = [];
      const missingPersistTaps: string[] = [];
      const missingPlaceholderColor: string[] = [];

      for (const file of activeScreens) {
        const src = fs.readFileSync(path.join(SCREENS_DIR, file), 'utf8');
        if (src.includes("behavior={Platform.OS === 'ios' ? 'padding' : undefined}")) {
          badKav.push(file);
        }
        if (src.includes('<TextInput') && !src.includes('keyboardShouldPersistTaps')) {
          missingPersistTaps.push(file);
        }
        if (src.includes('<TextInput') && !src.includes('placeholderTextColor')) {
          missingPlaceholderColor.push(file);
        }
      }

      assert.strictEqual(badKav.length, 0, `Screens with undefined Android KAV: ${badKav.join(', ')}`);
      assert.strictEqual(
        missingPersistTaps.length,
        0,
        `TextInput screens missing keyboardShouldPersistTaps: ${missingPersistTaps.join(', ')}`
      );
      assert.strictEqual(
        missingPlaceholderColor.length,
        0,
        `TextInput screens missing placeholderTextColor: ${missingPlaceholderColor.join(', ')}`
      );
    }
  );

  await runTest(
    'Batch H: Header icon buttons, NotificationBellButton, and Drawer close buttons meet >=44pt touch target',
    () => {
      const activeScreens = getActiveScreenFiles();
      const smallHeaderButtons: string[] = [];

      for (const file of activeScreens) {
        const src = fs.readFileSync(path.join(SCREENS_DIR, file), 'utf8');
        if (/headerIconButton:\s*\{[^}]*width:\s*(3[0-9]|40)\b/.test(src)) {
          smallHeaderButtons.push(file);
        }
      }

      assert.strictEqual(
        smallHeaderButtons.length,
        0,
        `Screens with headerIconButton < 44pt: ${smallHeaderButtons.join(', ')}`
      );

      const appHeaderSrc = readFile('src/components/ui/AppHeader.tsx');
      assert.ok(
        appHeaderSrc.includes('width: UI_SPACING.minTouchSize') &&
          !appHeaderSrc.includes('bellButton: {\n    width: 36'),
        'NotificationBellButton must be >= 44x44'
      );

      for (const drawer of [
        'src/components/OwnerMenuDrawer.tsx',
        'src/components/GarageMenuDrawer.tsx',
        'src/components/AdminMenuDrawer.tsx',
      ]) {
        const src = readFile(drawer);
        assert.ok(
          src.includes('width: 44,') && src.includes('accessibilityViewIsModal'),
          `${drawer} must have 44x44 close button and accessibilityViewIsModal`
        );
      }
    }
  );

  await runTest(
    'Dark Mode & Hygiene: DateField enforces light themeVariant on iOS and zero dead notificationDot styles remain',
    () => {
      const dateFieldSrc = readFile('src/components/ui/DateField.tsx');
      assert.ok(
        dateFieldSrc.includes('themeVariant="light"'),
        'DateField must set themeVariant="light" for iOS dark-mode readability'
      );

      const activeScreens = getActiveScreenFiles();
      const dotScreens: string[] = [];
      for (const file of activeScreens) {
        const src = fs.readFileSync(path.join(SCREENS_DIR, file), 'utf8');
        if (src.includes('notificationDot')) {
          dotScreens.push(file);
        }
      }
      assert.strictEqual(
        dotScreens.length,
        0,
        `Dead notificationDot styles still present in: ${dotScreens.join(', ')}`
      );
    }
  );

  await runTest(
    'Batch E, H & J: Role dashboards have accessible tablists, OwnerHome shows live vehicle snapshot, and deferred screens are preserved',
    () => {
      for (const dash of [
        'src/screens/OwnerHomeScreen.tsx',
        'src/screens/VehiclesScreen.tsx',
        'src/screens/GarageOverviewScreen.tsx',
        'src/screens/AdminDashboardScreen.tsx',
      ]) {
        const src = readFile(dash);
        assert.ok(
          src.includes('accessibilityRole="tablist"') &&
            src.includes('accessibilityRole="tab"'),
          `${dash} bottom nav must expose tablist/tab accessibility roles`
        );
      }

      const ownerHome = readFile('src/screens/OwnerHomeScreen.tsx');
      assert.ok(
        ownerHome.includes('MY GARAGE OVERVIEW') &&
          ownerHome.includes('Scan Service QR') &&
          ownerHome.includes('useWindowDimensions'),
        'OwnerHomeScreen must display responsive real-data garage overview & quick actions'
      );

      const logoutModal = readFile('src/components/LogoutConfirmation.tsx');
      assert.ok(
        logoutModal.includes('accessibilityViewIsModal') &&
          logoutModal.includes('accessibilityRole="button"'),
        'LogoutConfirmation must expose modal & button accessibility attributes'
      );

      const authStack = readFile('src/navigation/AuthStack.tsx');
      assert.ok(
        authStack.includes("BackHandler.addEventListener('hardwareBackPress'"),
        'AuthStack must handle Android hardware Back'
      );

      assert.ok(
        fs.existsSync(path.join(SCREENS_DIR, 'DashboardScreen.tsx')),
        'Legacy DashboardScreen.tsx must be preserved per Phase 5 scope'
      );
      assert.ok(
        fs.existsSync(path.join(SCREENS_DIR, 'GarageOcrReviewScreen.tsx')),
        'GarageOcrReviewScreen.tsx must be preserved per Phase 5 scope'
      );
    }
  );

  console.log(`\nPhase 5 UI & Compatibility Tests: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
