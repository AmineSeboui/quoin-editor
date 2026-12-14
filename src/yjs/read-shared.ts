import * as Y from 'yjs';
import { createDoc } from '../engine/model/doc';
import type { EngineBlock, EngineDoc } from '../engine/model/types';
import { isAtomEmbed, readMarker, regionNameOf, type Marker } from './doc-shape';
import { inlineOfOps, type InsertOp } from './inline-codec';
import { createLayout, emptySpan, type Entry, type Layout, type Region, type Seg, type Span } from './layout';
import { holdsOnly, noRequiredRegions, type RequiredRegions } from './required-regions';

type Op = { insert: unknown; attributes?: Record<string, unknown> };
type Reader = ReturnType<typeof reader>;
type Stray = { host: Span; at: number; length: number; ops: InsertOp[]; after: Region | null };

/** Reads a shared text op by op, as `readItems` gives them. */
export function reader(required: RequiredRegions) {
  const spans = [emptySpan()];
  const entries = new Map<string, Entry>();
  const markers = new Map<Entry, Marker>();
  const order: Region[] = [];
  const held = new Map<Seg, InsertOp[]>();
  const strays: Stray[] = [];
  let span = spans[0];
  let entry: Entry | null = null;
  let open: Seg | null = null;
  let stray: Stray | null = null;

  const segFor = (region: Region, host: Span, at: number, ops: InsertOp[] = []): Seg => {
    const seg: Seg = { host, region, at, length: 0 };
    host.segs.push(seg);
    held.set(seg, ops);
    return seg;
  };
  const opened = (region: Region) => {
    const seg = segFor(region, span, span.length + 1);
    region.segs.push(seg);
    return seg;
  };

  function content(op: InsertOp, length: number): void {
    if (open !== null) {
      open.length += length;
      held.get(open)!.push(op);
    } else if (span.index === 0 || span.entry !== null) {
      if (stray === null) {
        stray = { host: span, at: span.length, length: 0, ops: [], after: order[order.length - 1] ?? null };
        strays.push(stray);
      }
      stray.length += length;
      stray.ops.push(op);
    }
  }

  function marker(map: Y.Map<unknown>): void {
    span = emptySpan();
    span.index = spans.length;
    spans.push(span);
    [open, stray] = [null, null];
    const fields = readMarker(map);
    const kept = fields !== null && !entries.has(fields.id);
    entry = kept ? { id: fields.id, map, span, regions: [], copies: [] } : null;
    if (entry !== null) {
      span.entry = entry;
      entries.set(entry.id, entry);
      markers.set(entry, fields!);
    } else if (fields !== null) {
      span.copyOf = entries.get(fields.id)!;
      span.copyOf.copies.push(span);
    }
  }

  function embed(value: unknown): void {
    let name = regionNameOf(value);
    stray = null;
    const missing = (one: string) => !entry!.regions.some((region) => region.name === one);
    if (name !== null && entry !== null) {
      // A region a text block's type does not have, which concurrent type changes or table edits can leave, reads as
      // one the type lacks, or as none.
      const needed = required(markers.get(entry)!.type);
      if (holdsOnly(needed) && !needed.includes(name)) name = needed.find(missing) ?? null;
      if (name !== null && missing(name)) {
        const region: Region = { name, entry, segs: [] };
        entry.regions.push(region);
        order.push(region);
        open = opened(region);
        return;
      }
    }
    if (open !== null) open = opened(open.region);
  }

  return {
    read(op: Op): void {
      const { insert } = op;
      if (typeof insert === 'string' || isAtomEmbed(insert)) {
        const length = typeof insert === 'string' ? insert.length : 1;
        content(op as InsertOp, length);
        span.length += length;
        return;
      }
      if (insert instanceof Y.Map) marker(insert);
      else embed(insert);
      span.length += 1;
    },
    finish(): { doc: EngineDoc; layout: Layout } {
      const leading: Seg[] = [];
      const read: Seg[] = [];
      let unread = false;
      for (const { host, at, length, ops, after } of strays) {
        const region = after ?? order[0];
        unread ||= region === undefined;
        if (region === undefined) continue;
        const seg = segFor(region, host, at, ops);
        seg.length = length;
        read.push(seg);
        if (after === null) leading.push(seg);
        else region.segs.push(seg);
      }
      order[0]?.segs.unshift(...leading);
      const blocks = [...entries.values()].map((kept): EngineBlock => {
        const { type, indent, attrs } = markers.get(kept)!;
        for (const name of required(type)) {
          if (!kept.regions.some((region) => region.name === name)) kept.regions.push({ name, entry: kept, segs: [] });
        }
        const inline = (segs: readonly Seg[]) => inlineOfOps(segs.flatMap((seg) => held.get(seg)!));
        const regions = kept.regions.map(({ name, segs }) => [name, inline(segs)]);
        return { id: kept.id, type, indent, attrs: attrs?.toJSON() ?? {}, regions: Object.fromEntries(regions) };
      });
      const layout = createLayout(spans, entries, { read, leading: new Set(leading), unread });
      return { doc: createDoc(blocks), layout };
    },
  };
}

/**
 * The document every client reads from the shared text, and where the text holds it. It is read the same way by every
 * client and never written back, so concurrent changes that leave the text out of shape are read, not repaired:
 * - a block starts at each marker; a later marker of an id already read, or one without an id, starts a stretch that
 *   is not read at all;
 * - in a block whose type needs regions, a region start of a region the type does not have reads as the first region
 *   the type needs and the block lacks so far, or is skipped when there is none;
 * - a region start the block already has, or an embed that is neither a marker, a region start nor an atom, is
 *   skipped, and the region before it goes on after it;
 * - characters outside a region join the region before them in the text, or the first region of the document when
 *   no region comes before them, and are dropped when the document has no region;
 * - a marker's missing type reads as '', its missing indent as 0 and its missing attrs as none;
 * - a region `required` names for the block's type that the text does not hold reads as empty.
 */
export function readShared(
  text: Y.Text,
  required: RequiredRegions = noRequiredRegions,
): { doc: EngineDoc; layout: Layout } {
  const read = reader(required);
  readItems(text, () => read, read);
  return read.finish();
}

/**
 * Gives each item of the text, as Y.Text.toDelta gives it with the formatting in force from the start of the text, to
 * `read`, then to the reader `readerOf` gives for each marker from that marker on, without building the delta of the
 * whole text. Content the Y.Text API never writes is given one value at a time, as embeds.
 */
export function readItems(
  text: Y.Text,
  readerOf: (marker: Y.Map<unknown>) => Pick<Reader, 'read'> | undefined,
  read?: Pick<Reader, 'read'>,
): void {
  const attributes = new Map<string, unknown>();
  for (let item = text._start; item !== null; item = item.right) {
    const { content } = item;
    if (item.deleted) continue;
    if (content instanceof Y.ContentFormat) {
      if (content.value === null) attributes.delete(content.key);
      else attributes.set(content.key, content.value);
      continue;
    }
    for (const insert of content instanceof Y.ContentString ? [content.str] : content.getContent()) {
      if (insert instanceof Y.Map) read = readerOf(insert);
      read?.read({ insert, attributes: Object.fromEntries(attributes) });
    }
  }
}
