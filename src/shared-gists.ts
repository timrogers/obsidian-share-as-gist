import { parseFrontMatter, stringifyFrontMatter } from './frontmatter';
import { DOTCOM_BASE_URL, Target } from './gists';

export interface SharedGist {
  id: string;
  url: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  filename: string;
  baseUrl: string;
}

export const getBaseUrlForSharedGist = (sharedGist: SharedGist): string =>
  sharedGist.baseUrl || DOTCOM_BASE_URL;

export const getTargetForSharedGist = (sharedGist: SharedGist): Target =>
  getBaseUrlForSharedGist(sharedGist) === DOTCOM_BASE_URL
    ? Target.Dotcom
    : Target.GitHubEnterpriseServer;

export const getSharedGistsForFile = (
  fileContents: string,
  target?: Target,
): SharedGist[] => {
  const { data } = parseFrontMatter(fileContents);

  const gists = data.gists || [];

  return (gists as SharedGist[]).filter((gist) => {
    if (typeof target === 'undefined') {
      return true;
    }

    return getTargetForSharedGist(gist) === target;
  });
};

export const upsertSharedGistForFile = (
  sharedGist: SharedGist,
  fileContents: string,
): string => {
  const { data, content } = parseFrontMatter(fileContents);
  const existingSharedGists = (data.gists || []) as SharedGist[];

  const matchingGist = existingSharedGists.find(
    (existingSharedGist) => existingSharedGist.id === sharedGist.id,
  );

  if (matchingGist) {
    const otherGists = existingSharedGists.filter(
      (existingSharedGist) => existingSharedGist !== matchingGist,
    );

    const gists = [...otherGists, sharedGist];
    const updatedData = { ...data, gists };
    return stringifyFrontMatter(content, updatedData);
  } else {
    const gists = [...existingSharedGists, sharedGist];
    const updatedData = { ...data, gists };
    return stringifyFrontMatter(content, updatedData);
  }
};

export const removeSharedGistForFile = (
  sharedGist: SharedGist,
  fileContents: string,
): string => {
  const { data, content } = parseFrontMatter(fileContents);
  const existingSharedGists = (data.gists || []) as SharedGist[];

  const sharedGistsWithGistRemoved = existingSharedGists.filter(
    (existingSharedGist) => existingSharedGist.id !== sharedGist.id,
  );

  const updatedData = { ...data, gists: sharedGistsWithGistRemoved };
  if (sharedGistsWithGistRemoved.length === 0)
    delete (updatedData as Record<string, unknown>).gists;
  return stringifyFrontMatter(content, updatedData);
};
