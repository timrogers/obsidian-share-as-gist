import { App } from 'obsidian';
import { DOTCOM_BASE_URL, Target } from './gists';

const LEGACY_DOTCOM_ACCESS_TOKEN_LOCAL_STORAGE_KEY =
  'share_as_gist_dotcom_access_token';
const GHES_BASE_URL_LOCAL_STORAGE_KEY = 'share_as_gist_ghes_base_url';
const LEGACY_GHES_ACCESS_TOKEN_LOCAL_STORAGE_KEY =
  'share_as_gist_ghes_access_token';

// The access tokens live in Obsidian's SecretStorage. The plugin settings only
// hold the *name* of the secret to use for each target, which the user picks
// (or creates) from the settings tab.
export interface AccessTokenSecretSettings {
  dotcomAccessTokenSecret: string;
  ghesAccessTokenSecret: string;
}

export interface StorageContext {
  app: App;
  settings: AccessTokenSecretSettings;
}

const DEFAULT_DOTCOM_ACCESS_TOKEN_SECRET = 'share-as-gist-dotcom-token';
const DEFAULT_GHES_ACCESS_TOKEN_SECRET = 'share-as-gist-ghes-token';

const TOKEN_MIGRATIONS: Array<{
  legacyKey: string;
  settingKey: keyof AccessTokenSecretSettings;
  defaultSecret: string;
}> = [
  {
    legacyKey: LEGACY_DOTCOM_ACCESS_TOKEN_LOCAL_STORAGE_KEY,
    settingKey: 'dotcomAccessTokenSecret',
    defaultSecret: DEFAULT_DOTCOM_ACCESS_TOKEN_SECRET,
  },
  {
    legacyKey: LEGACY_GHES_ACCESS_TOKEN_LOCAL_STORAGE_KEY,
    settingKey: 'ghesAccessTokenSecret',
    defaultSecret: DEFAULT_GHES_ACCESS_TOKEN_SECRET,
  },
];

const loadString = (app: App, key: string): string | null => {
  const value = app.loadLocalStorage(key) as unknown;
  return typeof value === 'string' ? value : null;
};

const getSecret = (app: App, secretName: string): string | null =>
  secretName ? app.secretStorage.getSecret(secretName) : null;

/**
 * Moves access tokens from the vault's local storage, where earlier versions
 * kept them, into SecretStorage. Plugin settings sync between devices
 * but local storage and SecretStorage don't, so this runs on every device and
 * reuses a secret name that has already been synced from another device.
 *
 * Returns true if the settings changed and need to be saved.
 */
export const migrateAccessTokensToSecretStorage = (
  context: StorageContext,
): boolean => {
  const { app, settings } = context;
  let settingsChanged = false;

  for (const { legacyKey, settingKey, defaultSecret } of TOKEN_MIGRATIONS) {
    const legacyToken = loadString(app, legacyKey);
    if (!legacyToken) continue;

    const secretName = settings[settingKey] || defaultSecret;
    if (getSecret(app, secretName) === null) {
      app.secretStorage.setSecret(secretName, legacyToken);
    }
    if (settings[settingKey] !== secretName) {
      settings[settingKey] = secretName;
      settingsChanged = true;
    }
    app.saveLocalStorage(legacyKey, null);
  }

  return settingsChanged;
};

export const getDotcomAccessToken = (context: StorageContext): string | null =>
  getSecret(context.app, context.settings.dotcomAccessTokenSecret);

export const isDotcomEnabled = (context: StorageContext): boolean =>
  !!getDotcomAccessToken(context);

export const getGhesBaseUrl = (app: App): string | null =>
  loadString(app, GHES_BASE_URL_LOCAL_STORAGE_KEY);
export const setGhesBaseUrl = (app: App, baseUrl: string): void =>
  app.saveLocalStorage(GHES_BASE_URL_LOCAL_STORAGE_KEY, baseUrl);

export const getGhesAccessToken = (context: StorageContext): string | null =>
  getSecret(context.app, context.settings.ghesAccessTokenSecret);

export const isGhesEnabled = (context: StorageContext): boolean =>
  !!getGhesBaseUrl(context.app) && !!getGhesAccessToken(context);

export const isTargetEnabled = (
  context: StorageContext,
  target: Target,
): boolean => {
  switch (target) {
    case Target.Dotcom:
      return isDotcomEnabled(context);
    case Target.GitHubEnterpriseServer:
      return isGhesEnabled(context);
  }
};

export const getTargetBaseUrl = (app: App, target: Target): string | null => {
  switch (target) {
    case Target.Dotcom:
      return DOTCOM_BASE_URL;
    case Target.GitHubEnterpriseServer:
      return getGhesBaseUrl(app);
  }
};

export const getTargetAccessToken = (
  context: StorageContext,
  target: Target,
): string | null => {
  switch (target) {
    case Target.Dotcom:
      return getDotcomAccessToken(context);
    case Target.GitHubEnterpriseServer:
      return getGhesAccessToken(context);
  }
};

export const getAccessTokenForBaseUrl = (
  context: StorageContext,
  baseUrl: string | null,
): string | null => {
  if (baseUrl === DOTCOM_BASE_URL) {
    return getDotcomAccessToken(context);
  } else {
    return getGhesAccessToken(context);
  }
};
