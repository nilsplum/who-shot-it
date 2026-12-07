/**
 * Draws every app icon and launch screen of both apps, and the store icons and graphic,
 * from the one icon `web/icons/icon.svg` in the app's colours (the theme in
 * `styles/app.css`, through `colours.mjs`). Run by `./scripts/release-apps.sh` before every
 * build, so the native projects always show the current icon; the output is identical for
 * identical input, so an unchanged icon changes no file.
 *
 * Renders with the end-to-end tests' Chromium (Playwright), so it needs no image tool.
 * Writes into the native projects (committed, so Android Studio and Xcode open complete
 * projects) and into the store images `listing.mjs` names (IMAGES, in `store/images/`;
 * committed: the Android ones are uploaded by hand, the iPhone store takes its icon from the
 * app, and `./scripts/dev.sh store` shows them all).
 *
 * The icon has two layers, `#bg` and `#mark`: iPhone icons use both; Android's adaptive
 * icon gets them as separate images (background and foreground), with the mark inside the
 * 66 dp safe zone so no launcher mask cuts it. The launch screens show the logo for dark
 * backgrounds (the file's second view, `#logo`), the same logo the app's start screen shows
 * (`ui.js` `hero`), `LAUNCH_LOGO` wide in the middle of the app's dark, where the opening
 * (`web/js/intro.js`) starts from it. Both get the logo alone, on nothing, and put it on the
 * dark themselves: the iPhone's launch storyboard (`LaunchScreen.storyboard`) at its size in
 * points (1x, 2x and 3x), Android's launch screen (`res/values/styles.xml`) as its icon, which
 * it draws in a 288 dp box. A small logo, not a whole screen: iOS shows a launch image of a
 * whole screen's size as black.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { LAUNCH_LOGO } from '../../web/shared/config.js';
import { colour } from './colours.mjs';
import { IMAGES } from './listing.mjs';

const ROOT = path.join(import.meta.dirname, '..', '..');
const at = (...parts) => path.join(ROOT, ...parts);

const icon = fs.readFileSync(at('web/icons/icon.svg'), 'utf8').replace('<svg ', '<svg width="100%" height="100%" ');
/** The same file showing its second view, the logo for dark backgrounds (`#logo`). */
const logo = icon.replace('viewBox="0 0 100 100"', 'viewBox="100 0 100 100"');
const font = fs.readFileSync(at('web/fonts/bricolage-grotesque-800.woff2')).toString('base64');

/** The page that draws one image; `only` hides the other layer ('bg' or 'mark'). */
const page = (body, { background = 'transparent', only = null } = {}) => `<style>
  body { margin: 0; height: 100vh; display: grid; place-items: center; background: ${background}; }
  ${only === 'bg' ? '#mark { display: none; }' : ''} ${only === 'mark' ? '#bg { display: none; }' : ''}
  @font-face { font-family: B; src: url(data:font/woff2;base64,${font}); }
</style><body>${body}</body>`;

/** The icon at `share` of the shorter side, optionally with iOS-like rounded corners. */
const sized = (share, rounded = false) => `<div style="width:${share * 100}vmin;height:${share * 100}vmin;${rounded ? 'border-radius:22.37%;overflow:hidden;' : ''}">${icon}</div>`;

const fullIcon = page(sized(1));
/** The logo for dark backgrounds at `share` of the image's side, on nothing (the launch screens). */
const launch = (share) => page(`<div style="width:${share * 100}vmin;height:${share * 100}vmin">${logo}</div>`);
/** The box Android's launch screen draws its icon in (288 dp; drawn at 4 px per dp so every screen gets it sharp), with the logo `LAUNCH_LOGO` dp wide in its middle. */
const ANDROID_LAUNCH_BOX = 288;
/** The Android store's banner (its feature graphic): the icon's own background, the icon, the name in the dark colour. */
const featureGraphic = page(`<div style="position:fixed;inset:0">${icon.replace('<svg ', '<svg preserveAspectRatio="none" ').replace('id="mark"', 'id="mark-hidden" style="display:none"')}</div>
  <div style="position:relative;display:flex;align-items:center;gap:56px">
    <div style="width:300px;height:300px;border-radius:22.37%;overflow:hidden;box-shadow:0 20px 50px color-mix(in srgb, ${colour('stage')} 25%, transparent)">${icon}</div>
    <div style="font:800 100px/1 B;color:${colour('dark')};letter-spacing:-2px">Who<br>Shot It?</div></div>`);

const android = 'android/app/src/main/res';
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

/** [file, width, height, html, transparent] */
const targets = [
  // iPhone: the App Store icon (opaque, iOS rounds the corners) and the launch screen's logo
  // (`Splash`, at 1x, 2x and 3x; its Contents.json names the three).
  ['ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', 1024, 1024, fullIcon],
  ...[1, 2, 3].map((x) => [`ios/App/App/Assets.xcassets/Splash.imageset/splash@${x}x.png`, LAUNCH_LOGO * x, LAUNCH_LOGO * x, launch(1), true]),
  // Android: the adaptive icon's two layers (108 dp; the mark within the 66 dp safe zone)
  // and the launch icon (one image, which the launch screen scales into its box).
  ...Object.entries(densities).flatMap(([d, x]) => [
    [`${android}/mipmap-${d}/ic_launcher_foreground.png`, 108 * x, 108 * x, page(sized(66 / 108), { only: 'mark' }), true],
    [`${android}/mipmap-${d}/ic_launcher_background.png`, 108 * x, 108 * x, page(sized(1), { only: 'bg' })],
  ]),
  [`${android}/drawable-nodpi/splash_logo.png`, ANDROID_LAUNCH_BOX * 4, ANDROID_LAUNCH_BOX * 4, launch(LAUNCH_LOGO / ANDROID_LAUNCH_BOX), true],
  // The stores' icons and banner, at the sizes the stores ask for (listing.mjs).
  ...[[IMAGES.ios.icon, fullIcon], [IMAGES.android.icon, fullIcon], [IMAGES.android.featureGraphic, featureGraphic]]
    .map(([image, html]) => [image.file, image.width, image.height, html]),
];

const browser = await chromium.launch();
const tab = await browser.newPage();
for (const [file, width, height, html, transparent = false] of targets) {
  await tab.setViewportSize({ width, height });
  await tab.setContent(html);
  fs.mkdirSync(path.dirname(at(file)), { recursive: true });
  await tab.screenshot({ path: at(file), omitBackground: transparent });
}
await browser.close();
console.log(`✓ ${targets.length} icons, launch screens and store graphics drawn from web/icons/icon.svg`);
