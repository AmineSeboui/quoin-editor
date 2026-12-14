import { replaceBlockStep, type CodecContext, type EngineBlock, type Inline } from '../../engine';
import { specFor } from '../../engine/blocks/unknown-spec';
import type { InternalEditor } from '../../engine/extension/editor';
import { sameValue } from '../../engine/model/same-value';
import { HISTORY_GROUP } from '../../engine/state/history';
import { blockByType, seedData, type AnyBlockDefinition } from '../../registry';
import type { ViewController } from '../../view';
import { opensEditor } from '../block-drawing';
import { insertBlockToWrite } from '../insert-blocks';

type Data = Record<string, unknown>;
type Regions = Readonly<Record<string, Inline>>;

const internal = (controller: ViewController) => controller.editor as InternalEditor;

export function readBlockData(controller: ViewController, block: EngineBlock): Data {
  return internal(controller).codec.toQuoin(block).data;
}

// A region the data writes as it already reads keeps its text, so that writing the rest of the data changes no text.
function keptText(current: Regions, next: Regions, { inline }: CodecContext): Regions {
  const same = (key: string) => Object.hasOwn(current, key) && inline.serialize(current[key]) === inline.serialize(next[key]);
  return Object.fromEntries(Object.keys(next).map((key) => [key, same(key) ? current[key] : next[key]]));
}

// Read from the state at call time: an editor may write after an await, when the block has changed or gone. The write
// skips the view's edit(), which would hand focus that fell to the body to the block shell, away from the open editor.
export function writeBlockData(controller: ViewController, blockId: string, data: Data): void {
  const editor = internal(controller);
  const { doc, schema } = editor.state;
  const index = doc.index.get(blockId);
  if (index === undefined) return;
  const block = doc.blocks[index];
  const content = specFor(schema, block.type).fromData(data, editor.codec.context);
  const { attrs } = content;
  const regions = keptText(block.regions, content.regions, editor.codec.context);
  if (sameValue(attrs, block.attrs) && sameValue(regions, block.regions)) return;
  const tr = editor.createTransaction().step(replaceBlockStep({ ...block, attrs, regions }));
  editor.dispatch(tr.setMeta(HISTORY_GROUP, `block-data:${blockId}`));
}

export function insertAfterBlock(
  controller: ViewController,
  blockId: string,
  type: string,
  definitions: readonly AnyBlockDefinition[],
  onError?: (error: Error) => void,
): boolean {
  const editor = internal(controller);
  const data = seedData(blockByType(definitions, type), onError);
  if (data === null) return false;
  const content = data && specFor(editor.state.schema, type).fromData(data, editor.codec.context);
  controller.run(insertBlockToWrite({ type, ...content }, opensEditor(definitions, type), blockId));
  return true;
}
