import { isPortalAuthenticated, jsonResponse } from './_auth.js';
import { validatePortfolioLimits } from '../src/data/portalLimits.js';

const TARGET_FILE_PATH = 'src/data/portfolio.json';

function getGitHubConfig() {
  const githubToken = process.env.GITHUB_TOKEN;
  const githubRepo = process.env.GITHUB_REPO;
  const githubBranch = process.env.GITHUB_BRANCH || 'main';
  return { githubToken, githubRepo, githubBranch };
}

function buildGitHubHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'hrld-portfolio-portal',
    'Content-Type': 'application/json',
  };
}

export async function GET(request: Request): Promise<Response> {
  if (!isPortalAuthenticated(request)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const { githubToken, githubRepo, githubBranch } = getGitHubConfig();
  if (!githubToken || !githubRepo) {
    return jsonResponse(
      { error: 'GITHUB_TOKEN or GITHUB_REPO is not configured in Vercel Environment Variables.' },
      500
    );
  }

  const apiUrl = `https://api.github.com/repos/${githubRepo}/contents/${TARGET_FILE_PATH}?ref=${encodeURIComponent(githubBranch)}`;

  try {
    const res = await fetch(apiUrl, {
      headers: buildGitHubHeaders(githubToken),
      cache: 'no-store',
    });

    if (!res.ok) {
      const errText = await res.text();
      return jsonResponse({ error: `GitHub read failed (${res.status}): ${errText}` }, 502);
    }

    const fileMeta = (await res.json()) as { content?: string; sha?: string };
    if (!fileMeta.content) {
      return jsonResponse({ error: 'GitHub response missing file content' }, 502);
    }

    const decoded = Buffer.from(fileMeta.content.replace(/\n/g, ''), 'base64').toString('utf8');
    const portfolio = JSON.parse(decoded) as unknown;
    return jsonResponse({ ok: true, mode: 'github', sha: fileMeta.sha, portfolio });
  } catch (err) {
    return jsonResponse(
      { error: (err as Error).message || 'Failed to read latest portfolio from GitHub' },
      500
    );
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isPortalAuthenticated(request)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const { githubToken, githubRepo, githubBranch } = getGitHubConfig();
  if (!githubToken || !githubRepo) {
    return jsonResponse(
      { error: 'GITHUB_TOKEN or GITHUB_REPO is not configured in Vercel Environment Variables.' },
      500
    );
  }

  let portfolioPayload: unknown;
  let commitMessage = 'Update portfolio content via HRLD Portal';
  try {
    const body = (await request.json()) as { portfolio?: unknown; message?: string };
    portfolioPayload = body.portfolio;
    if (body.message?.trim()) commitMessage = body.message.trim();
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  if (!portfolioPayload || typeof portfolioPayload !== 'object') {
    return jsonResponse({ error: 'Missing portfolio data' }, 400);
  }

  const formattedJson = JSON.stringify(portfolioPayload, null, 2) + '\n';
  const validation = validatePortfolioLimits(
    portfolioPayload,
    Buffer.byteLength(formattedJson, 'utf8')
  );
  if (validation.errors.length > 0) {
    return jsonResponse({ error: validation.errors[0], errors: validation.errors }, 400);
  }

  const apiUrl = `https://api.github.com/repos/${githubRepo}/contents/${TARGET_FILE_PATH}`;
  const ghHeaders = buildGitHubHeaders(githubToken);

  try {
    let sha: string | undefined;
    const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(githubBranch)}`, {
      headers: ghHeaders,
      cache: 'no-store',
    });
    if (getRes.ok) {
      const existing = (await getRes.json()) as { sha?: string };
      sha = existing.sha;
    } else if (getRes.status !== 404) {
      const errText = await resErrorText(getRes);
      return jsonResponse({ error: `GitHub read failed (${getRes.status}): ${errText}` }, 502);
    }

    const contentBase64 = Buffer.from(formattedJson, 'utf8').toString('base64');

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: ghHeaders,
      body: JSON.stringify({
        message: commitMessage,
        content: contentBase64,
        branch: githubBranch,
        ...(sha ? { sha } : {}),
      }),
    });

    if (!putRes.ok) {
      const errText = await resErrorText(putRes);
      return jsonResponse({ error: `GitHub commit failed (${putRes.status}): ${errText}` }, 502);
    }

    const result = (await putRes.json()) as { commit?: { sha?: string; html_url?: string } };
    return jsonResponse({
      ok: true,
      mode: 'github',
      commitSha: result.commit?.sha,
      commitUrl: result.commit?.html_url,
    });
  } catch (err) {
    return jsonResponse({ error: (err as Error).message || 'Failed to publish to GitHub' }, 500);
  }
}

async function resErrorText(res: Response): Promise<string> {
  try {
    return await res.text();
  } catch {
    return 'Unknown GitHub error';
  }
}
