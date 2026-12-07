/**
 * The pure parts of the app's phone bridge (web/js/phone.js): where the server is, seen
 * from each place the page runs and for each environment a build is made for, where a build
 * gets a newer version, which invite links open a game, and each phone's way to all photos.
 */
import { describe, expect, test } from 'vitest';
import { APP, ENVIRONMENTS, SERVER } from '../../web/shared/config.js';
import { ENVIRONMENT } from '../../web/js/environment.js';
import environmentJs from '../../web/js/environment.js?raw';
import { allPhotosWay, codeFromLink, serverOrigin, updateLink } from '../../web/js/phone.js';

const SITE = ENVIRONMENTS.production.origin;

describe('the server origin', () => {
  test('inside the store apps it is the server of the build\'s environment; anywhere else the page\'s own origin', () => {
    for (const origin of SERVER.appOrigins) {
      expect(serverOrigin(origin)).toBe(SITE);
      expect(serverOrigin(origin, 'production')).toBe(SITE);
      expect(serverOrigin(origin, 'staging')).toBe(ENVIRONMENTS.staging.origin);
    }
    expect(serverOrigin('http://localhost:8799', 'staging')).toBe('http://localhost:8799');
    expect(serverOrigin('http://192.168.1.20:8787')).toBe('http://192.168.1.20:8787');
    for (const { origin } of Object.values(ENVIRONMENTS)) expect(serverOrigin(origin)).toBe(origin);
  });

  test('web/ says production: only the release script writes another environment, into the one build it makes', () => {
    expect(ENVIRONMENT).toBe('production');
    // The single line scripts/helpers/environments.sh rewrites in a native project's copy.
    expect(environmentJs.match(/^export const ENVIRONMENT = '[a-z]+';$/gm)).toEqual(["export const ENVIRONMENT = 'production';"]);
  });
});

test('a build gets a newer version where it came from: its store, TestFlight for a test iPhone build, nothing in a browser', () => {
  expect(updateLink('production', 'ios')).toBe(ENVIRONMENTS.production.update.ios);
  expect(updateLink('production', 'android')).toBe(ENVIRONMENTS.production.update.android);
  expect(updateLink('staging', 'ios')).toBe(ENVIRONMENTS.staging.update.ios);
  expect(updateLink('staging', 'android')).toBe(ENVIRONMENTS.staging.update.android);
  expect(updateLink('production', 'web')).toBeNull();
  // In the tests (no Capacitor) the page is a browser.
  expect(updateLink()).toBeNull();
});

describe('invite links', () => {
  test('the app link and the website link both give the code', () => {
    expect(codeFromLink(`${APP.scheme}://join/ABCD`)).toBe('ABCD');
    expect(codeFromLink(`${SITE}/ABCD`)).toBe('ABCD');
    expect(codeFromLink(`${SITE}/abcd/`)).toBe('ABCD');
  });

  test('anything else gives nothing', () => {
    expect(codeFromLink(`${APP.scheme}://join/AB0D`)).toBeNull();
    expect(codeFromLink(`${APP.scheme}://join/ABCDE`)).toBeNull();
    expect(codeFromLink(`${SITE}/legal`)).toBeNull();
    expect(codeFromLink('otherapp://join/ABCD')).toBeNull();
    expect(codeFromLink(null)).toBeNull();
  });
});

describe('the way to all photos', () => {
  test('before the first answer, the phone\'s own question, with its button for all photos', () => {
    expect(allPhotosWay('ask', 'ios')).toEqual({ ask: true, tap: ['Allow Full Access'] });
    expect(allPhotosWay('ask', 'android')).toEqual({ ask: true, tap: ['Allow all'] });
  });

  test('the iPhone asks only once: after "Select" or "Don\'t Allow", only its settings turn all photos on', () => {
    for (const access of ['limited', 'denied']) expect(allPhotosWay(access, 'ios')).toEqual({ ask: false, tap: ['Photos', 'Full Access'] });
  });

  test('Android asks again while only some photos are shared; once refused for good, its settings', () => {
    expect(allPhotosWay('limited', 'android')).toEqual({ ask: true, tap: ['Allow all'] });
    expect(allPhotosWay('denied', 'android')).toEqual({ ask: false, tap: ['Permissions', 'Photos and videos', 'Allow all'] });
  });

  test('the website never asks for photos: anything but Android gets the iPhone\'s way', () => {
    expect(allPhotosWay('ask', 'web')).toEqual(allPhotosWay('ask', 'ios'));
  });
});
