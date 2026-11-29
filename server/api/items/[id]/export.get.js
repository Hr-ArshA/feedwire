import { getSessionUser } from '../../../utils/auth.js';
import { getArticle } from '../../../utils/article-store.js';
import { getTranslation } from '../../../utils/translate.js';
import { clientKey, enforceRateLimit } from '../../../utils/limits.js';
import {
  buildExport,
  buildTranslationExport,
  contentDisposition,
  isExportFormat,
} from '../../../utils/article-export.js';

/**
 * Downloads the cached article as HTML, Markdown or plain text. PDF is produced
 * by the browser from `/print/:id` so it keeps real fonts, images and RTL text.
 */
export default defineEventHandler(async (event) => {
  const itemId = Number(getRouterParam(event, 'id'));
  if (!Number.isInteger(itemId) || itemId <= 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid item id',
      data: { error: 'Invalid item id' },
    });
  }

  const format = String(getQuery(event).format ?? 'html').toLowerCase();
  if (!isExportFormat(format)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Unsupported format',
      data: { error: 'Supported formats: html, md, txt' },
    });
  }

  const rawLang = String(getQuery(event).lang ?? '').trim().toLowerCase();
  const lang = /^[a-z]{2}(-[a-z]{2})?$/i.test(rawLang) ? rawLang : '';
  const user = await getSessionUser(event);
  await enforceRateLimit(event, 'article-export', 60, 3600, clientKey(event, user));
  const article = await getArticle(itemId, user?.id ?? null);

  if (lang) {
    const translation = await getTranslation(itemId, lang);
    if (!translation?.text) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Translation is not available',
        data: { error: 'Get the translation first, then export it.' },
      });
    }
    const exported = buildTranslationExport(article, translation, format);
    setHeader(event, 'content-type', exported.contentType);
    setHeader(event, 'content-disposition', contentDisposition(exported.filename));
    setHeader(event, 'cache-control', 'private, max-age=0, must-revalidate');
    return exported.body;
  }

  if (!article.html) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Article content is not available',
      data: { error: article.error || 'Article content is not available' },
    });
  }

  const { body, contentType, filename } = buildExport(article, format);

  setHeader(event, 'content-type', contentType);
  setHeader(event, 'content-disposition', contentDisposition(filename));
  setHeader(event, 'cache-control', 'private, max-age=0, must-revalidate');
  return body;
});
