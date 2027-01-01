import type { Db } from "./db.js";

export type Status = "open" | "done" | "removed";

export interface Item {
  id: number;
  list: string;
  text: string;
  status: Status;
  /** YYYY-MM-DD, or null. */
  dueOn: string | null;
}

export interface NewItem {
  text: string;
  list: string;
  dueOn?: string;
}

export interface Change {
  id: number;
  /** The item's text now. A wrong number then changes nothing, and an approval can quote the item. */
  item: string;
  status?: Status;
  newText?: string;
  list?: string;
  /** Null clears the date. */
  dueOn?: string | null;
}

/** More than this won't fit a text anyway. */
const MAX_SHOWN = 100;
const COLUMNS = `id, list, text, status, due_on::text as "dueOn"`;

/** One spelling for each list, so "Shopping " and "shopping" are the same. */
export function listName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Open items come soonest due first. Finished ones come newest first. */
export async function listItems(
  db: Db,
  { list, status = "open", dueBy }: { list?: string; status?: Status; dueBy?: string } = {},
): Promise<{ items: Item[]; more: boolean }> {
  const rows = await db.query<Item>(
    `select ${COLUMNS} from items
     where status = $1 and ($2::text is null or list = $2) and ($3::date is null or due_on <= $3::date)
     order by ${status === "open" ? "due_on nulls last, list, id" : "closed_at desc, id desc"}
     limit ${MAX_SHOWN + 1}`,
    [status, list === undefined ? null : listName(list), dueBy ?? null],
  );
  return { items: rows.slice(0, MAX_SHOWN), more: rows.length > MAX_SHOWN };
}

/** Adds items. One that is already open on its list is returned as it stands, not added again. */
export async function addItems(db: Db, items: NewItem[]): Promise<{ added: Item[]; alreadyOpen: Item[] }> {
  const added: Item[] = [];
  const alreadyOpen: Item[] = [];
  for (const { text, list, dueOn } of items) {
    const values = [listName(list), text.trim()];
    const [created] = await db.query<Item>(
      `insert into items (list, text, due_on) values ($1, $2, $3::date)
       on conflict (list, lower(text)) where status = 'open' do nothing
       returning ${COLUMNS}`,
      [...values, dueOn ?? null],
    );
    if (created) {
      added.push(created);
      continue;
    }
    const [existing] = await db.query<Item>(
      `select ${COLUMNS} from items where list = $1 and lower(text) = lower($2) and status = 'open'`,
      values,
    );
    if (existing) alreadyOpen.push(existing);
  }
  return { added, alreadyOpen };
}

/** Changes items, and says which ones it couldn't find or would have duplicated. Nothing is erased. */
export async function changeItems(
  db: Db,
  changes: Change[],
): Promise<{ changed: Item[]; failed: { id: number; reason: string }[] }> {
  const changed: Item[] = [];
  const failed: { id: number; reason: string }[] = [];
  for (const { id, item, status, newText, list, dueOn } of changes) {
    try {
      const [row] = await db.query<Item>(
        `update items set
           status = coalesce($3::text, status),
           text = coalesce($4::text, text),
           list = coalesce($5::text, list),
           due_on = case when $6::boolean then $7::date else due_on end,
           closed_at = case
             when coalesce($3::text, status) = 'open' then null
             when status = 'open' then now()
             else closed_at
           end
         where id = $1 and lower(text) = lower($2)
         returning ${COLUMNS}`,
        [
          id,
          item.trim(),
          status ?? null,
          newText?.trim() ?? null,
          list === undefined ? null : listName(list),
          dueOn !== undefined,
          dueOn ?? null,
        ],
      );
      if (row) changed.push(row);
      else failed.push({ id, reason: "No item has that id and text. List the items again." });
    } catch (error) {
      // 23505: the unique index on open items.
      if ((error as { code?: string }).code !== "23505") throw error;
      failed.push({ id, reason: "That list already has an open item with that text." });
    }
  }
  return { changed, failed };
}

const quote = (text: string) => `"${text.trim()}"`;

/** What Matthew sees if he has to approve new items. */
export function addPrompt(items: NewItem[]): string {
  const lines = items.map(
    ({ text, list, dueOn }) => `${quote(text)} to ${listName(list)}${dueOn ? `, due ${dueOn}` : ""}`,
  );
  return `Add ${lines.join("; ")}?`;
}

/** What Matthew sees if he has to approve changes. */
export function changePrompt(changes: Change[]): string {
  const lines = changes.map(({ item, status, newText, list, dueOn }) => {
    const parts = [
      status === "done" && "mark as done",
      status === "removed" && "remove",
      status === "open" && "reopen",
      newText !== undefined && `reword to ${quote(newText)}`,
      list !== undefined && `move to ${listName(list)}`,
      dueOn === null && "clear the due date",
      typeof dueOn === "string" && `make due ${dueOn}`,
    ].filter(Boolean);
    return `${quote(item)}: ${parts.join(", ")}`;
  });
  return `Change ${lines.join("; ")}?`;
}
