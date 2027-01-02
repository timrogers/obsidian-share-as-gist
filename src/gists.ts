import { Octokit } from '@octokit/rest';
import { getBaseUrlForSharedGist, SharedGist } from './shared-gists';
import {
  getAccessTokenForBaseUrl,
  getTargetBaseUrl,
  StorageContext,
} from './storage';

export enum Target {
  Dotcom = 'dotcom',
  GitHubEnterpriseServer = 'github_enterprise_server',
}

export const DOTCOM_BASE_URL = 'https://api.github.com';

export enum CreateGistResultStatus {
  Succeeded = 'succeeded',
  Failed = 'failed',
}

export enum DeleteGistResultStatus {
  Succeeded = 'succeeded',
  Failed = 'failed',
}

type SuccessfulCreateGistResult = {
  status: CreateGistResultStatus.Succeeded;
  sharedGist: SharedGist;
  errorMessage: null;
};

type FailedCreateGistResult = {
  status: CreateGistResultStatus.Failed;
  sharedGist: SharedGist | null;
  errorMessage: string;
};

export type CreateGistResult =
  SuccessfulCreateGistResult | FailedCreateGistResult;

interface CreateGistOptions {
  plugin: StorageContext;
  filename: string;
  description: string | null;
  content: string;
  isPublic: boolean;
  target: Target;
}

interface UpdateGistOptions {
  plugin: StorageContext;
  sharedGist: SharedGist;
  content: string;
}

interface DeleteGistOptions {
  plugin: StorageContext;
  sharedGist: SharedGist;
}

interface DeleteGistResult {
  status: DeleteGistResultStatus;
  errorMessage: string | null;
}

export const updateGist = async (
  opts: UpdateGistOptions,
): Promise<CreateGistResult> => {
  const { plugin, sharedGist, content } = opts;

  const baseUrl = getBaseUrlForSharedGist(sharedGist);
  const accessToken = getAccessTokenForBaseUrl(plugin, baseUrl);

  if (!accessToken) {
    return {
      status: CreateGistResultStatus.Failed,
      sharedGist: sharedGist,
      errorMessage: `No access token found for the ${baseUrl} target.`,
    };
  }

  try {
    const octokit = new Octokit({
      auth: accessToken,
      baseUrl,
    });

    const response = await octokit.rest.gists.update({
      gist_id: sharedGist.id,
      files: {
        [sharedGist.filename]: { content },
      },
    });

    return {
      status: CreateGistResultStatus.Succeeded,
      sharedGist: {
        ...sharedGist,
        updatedAt: response.data.updated_at ?? sharedGist.updatedAt,
      },
      errorMessage: null,
    };
  } catch (e) {
    return {
      status: CreateGistResultStatus.Failed,
      sharedGist: sharedGist,
      errorMessage: e instanceof Error ? e.message : String(e),
    };
  }
};

export const deleteGist = async (
  opts: DeleteGistOptions,
): Promise<DeleteGistResult> => {
  const { plugin, sharedGist } = opts;

  const baseUrl = getBaseUrlForSharedGist(sharedGist);
  const accessToken = getAccessTokenForBaseUrl(plugin, baseUrl);

  if (!accessToken) {
    return {
      status: DeleteGistResultStatus.Failed,
      errorMessage: `No access token found for the ${baseUrl} target.`,
    };
  }

  try {
    const octokit = new Octokit({
      auth: accessToken,
      baseUrl,
    });

    await octokit.rest.gists.delete({
      gist_id: sharedGist.id,
    });

    return {
      status: DeleteGistResultStatus.Succeeded,
      errorMessage: null,
    };
  } catch (e) {
    let errorMessage = 'An unknown error occurred.';
    if (e instanceof Error) {
      errorMessage = e.message;
    }

    return {
      status: DeleteGistResultStatus.Failed,
      errorMessage,
    };
  }
};

export const createGist = async (
  opts: CreateGistOptions,
): Promise<CreateGistResult> => {
  try {
    const { plugin, content, description, filename, isPublic, target } = opts;

    const baseUrl = getTargetBaseUrl(plugin.app, target);
    const accessToken = getAccessTokenForBaseUrl(plugin, baseUrl);

    const octokit = new Octokit({
      auth: accessToken,
      baseUrl: baseUrl ?? undefined,
    });

    const response = await octokit.rest.gists.create({
      description: description || filename,
      public: isPublic,
      files: {
        [filename]: { content },
      },
    });

    const {
      id,
      html_url: url,
      created_at: createdAt,
      updated_at: updatedAt,
    } = response.data;

    if (!id || !url || !createdAt || !updatedAt) {
      throw new Error('GitHub API response missing expected gist metadata.');
    }

    return {
      status: CreateGistResultStatus.Succeeded,
      sharedGist: {
        id,
        url,
        createdAt,
        updatedAt,
        filename,
        isPublic,
        baseUrl: baseUrl ?? '',
      },
      errorMessage: null,
    };
  } catch (e) {
    return {
      status: CreateGistResultStatus.Failed,
      sharedGist: null,
      errorMessage: e instanceof Error ? e.message : String(e),
    };
  }
};
