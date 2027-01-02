import { getFrontMatterInfo, parseYaml, stringifyYaml } from 'obsidian';

export interface ParsedFrontMatter {
  data: Record<string, unknown>;
  content: string;
}

export const parseFrontMatter = (fileContents: string): ParsedFrontMatter => {
  const frontMatterInfo = getFrontMatterInfo(fileContents);

  if (!frontMatterInfo.exists) {
    return { data: {}, content: fileContents };
  }

  const parsed = parseYaml(frontMatterInfo.frontmatter) as unknown;
  const data =
    parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};

  return {
    data,
    content: fileContents.slice(frontMatterInfo.contentStart),
  };
};

export const stripFrontMatter = (fileContents: string): string => {
  const frontMatterInfo = getFrontMatterInfo(fileContents);

  return frontMatterInfo.exists
    ? fileContents.slice(frontMatterInfo.contentStart)
    : fileContents;
};

export const stringifyFrontMatter = (
  content: string,
  data: Record<string, unknown>,
): string => {
  if (Object.keys(data).length === 0) {
    return content;
  }

  const yaml = stringifyYaml(data);
  const yamlWithTrailingNewline = yaml.endsWith('\n') ? yaml : `${yaml}\n`;

  return `---\n${yamlWithTrailingNewline}---\n${content}`;
};
