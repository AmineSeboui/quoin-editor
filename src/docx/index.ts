// The whole engine entry, so that the bundler splits none of the chunks the other entries share around the modules
// this entry reaches.
import '../engine/index';
import { sanitizeHref } from '../engine/markdown/urls';
import type { QuoinBlock } from '../engine/model/quoin-block';
import { engineBlocksOf } from '../engine/render/engine-blocks';
import { collectHeadings } from '../engine/render/toc-node';
import { createSchema } from '../engine/schema/create-schema';
import { pictureUrl } from '../export/asset-source';
import { createContext } from './docx-context';
import type { DocxOptions } from './docx-options';
import { hostBlocks } from './host-blocks';
import { pageSetup } from './page-setup';
import { checkedStyle } from './checked-style';
import { documentXml } from './document-xml';
import { loadImages } from '../export/images';
import { numberingXml } from './numbering-xml';
import { contentTypesXml, corePropertiesXml, documentRelationshipsXml, packageRelationshipsXml } from './package-xml';
import { stylesXml } from './styles-xml';
import { webBase } from '../export/link-target';
import { zipArchive } from './zip';

export type { FetchAsset } from '../export/fetch-asset';
export type { DocxMargins, DocxOptions, DocxStyle } from './docx-options';
export type {
  DocxBlockWriter,
  DocxBorder,
  DocxCell,
  DocxInline,
  DocxKit,
  DocxParagraphStyle,
  DocxPart,
  DocxPicture,
  DocxRow,
  DocxRunStyle,
  DocxTableStyle,
} from './kit/kit-types';

const WORD_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const IMAGE_TIMEOUT = 10_000;
const IMAGE_CONCURRENCY = 4;

const encode = (xml: string) => new TextEncoder().encode(xml);

/** The blocks as a Word document. It runs in a browser, a worker or Node 18 and later, with no DOM and no dependency. */
export async function toDocx(blocks: readonly QuoinBlock[], options: DocxOptions = {}): Promise<Blob> {
  const page = pageSetup(options);
  const style = checkedStyle(options.style);
  const schema = options.schema ?? createSchema();
  const resolveAssetUrl = options.resolveAssetUrl ?? sanitizeHref;
  const engine = engineBlocksOf(blocks, schema);
  const urls = engine.filter((block) => block.type === 'IMAGE').map((block) => pictureUrl(block, resolveAssetUrl));
  const images = await loadImages(
    urls.filter((url): url is string => url !== null),
    {
      fetchAsset: options.fetchAsset,
      timeout: options.imageTimeout ?? IMAGE_TIMEOUT,
      concurrency: options.imageConcurrency ?? IMAGE_CONCURRENCY,
    },
  );
  const ctx = createContext({ schema, page, rtl: options.direction === 'rtl', mathml: options.mathml, resolveAssetUrl, baseUrl: webBase(options.baseUrl), headings: collectHeadings(engine, schema), images, host: hostBlocks(blocks, options.blocks) });
  const mainPart = documentXml(engine, ctx, options);
  const archive = await zipArchive([
    { path: '[Content_Types].xml', data: encode(contentTypesXml(ctx.media)) },
    { path: '_rels/.rels', data: encode(packageRelationshipsXml()) },
    { path: 'docProps/core.xml', data: encode(corePropertiesXml(options.title)) },
    { path: 'word/document.xml', data: encode(mainPart) },
    { path: 'word/styles.xml', data: encode(stylesXml(style, options.direction === 'rtl', options.lang)) },
    { path: 'word/numbering.xml', data: encode(numberingXml(ctx.lists)) },
    { path: 'word/_rels/document.xml.rels', data: encode(documentRelationshipsXml(ctx.relationships)) },
    ...ctx.media.map(({ path, data }) => ({ path, data })),
  ]);
  return new Blob([archive as BlobPart], { type: WORD_TYPE });
}
