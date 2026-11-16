import AsyncStorage from "@react-native-async-storage/async-storage";

export type ContactGroup = { id: string; name: string; contactIds: string[] };
const KEY = "@contatos/groups-v1";
let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();
export function subscribeGroups(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const normalized = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");

async function read(): Promise<ContactGroup[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (raw === null) return [];
  const data: unknown = JSON.parse(raw);
  if (
    !Array.isArray(data) ||
    data.some(
      (item) =>
        !item ||
        typeof item.id !== "string" ||
        !item.id ||
        typeof item.name !== "string" ||
        !item.name.trim() ||
        !Array.isArray(item.contactIds) ||
        item.contactIds.some((id: unknown) => typeof id !== "string" || !id),
    )
  ) {
    throw new Error(
      "Não foi possível ler os grupos salvos. Seus dados não foram substituídos.",
    );
  }
  if (new Set(data.map((item: ContactGroup) => item.id)).size !== data.length)
    throw new Error(
      "Há um problema nos grupos salvos. Seus dados não foram substituídos.",
    );
  return data.map((item: ContactGroup) => ({
    id: item.id,
    name: item.name,
    contactIds: [...new Set(item.contactIds)],
  }));
}
const ordered = (groups: ContactGroup[]) =>
  groups.sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR", {
      sensitivity: "base",
      numeric: true,
    }),
  );

export async function getGroups(): Promise<ContactGroup[]> {
  await queue;
  return ordered(await read());
}
function change(
  edit: (groups: ContactGroup[]) => ContactGroup[],
): Promise<ContactGroup[]> {
  const task = queue.then(async () => {
    const next = ordered(edit(await read()));
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    for (const listener of listeners) {
      try {
        listener();
      } catch {
        /* Storage is already committed. */
      }
    }
    return next;
  });
  queue = task.catch(() => {});
  return task;
}
function checkedName(
  value: string,
  groups: ContactGroup[],
  exceptId?: string,
): string {
  const name = value.trim().replace(/\s+/g, " ");
  if (!name || name.length > 40)
    throw new Error("Digite um nome de 1 a 40 caracteres.");
  if (
    groups.some(
      (group) =>
        group.id !== exceptId && normalized(group.name) === normalized(name),
    )
  )
    throw new Error("Já existe um grupo com esse nome.");
  return name;
}
export function createGroup(value: string): Promise<ContactGroup[]> {
  return change((groups) => {
    const name = checkedName(value, groups);
    let id: string;
    do {
      id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    } while (groups.some((group) => group.id === id));
    return [...groups, { id, name, contactIds: [] }];
  });
}
export function renameGroup(
  id: string,
  value: string,
): Promise<ContactGroup[]> {
  return change((groups) => {
    if (!groups.some((group) => group.id === id))
      throw new Error("Este grupo não está mais disponível.");
    const name = checkedName(value, groups, id);
    return groups.map((group) =>
      group.id === id ? { ...group, name } : group,
    );
  });
}
export function setGroupContacts(
  id: string,
  contactIds: string[],
): Promise<ContactGroup[]> {
  return change((groups) => {
    if (!groups.some((group) => group.id === id))
      throw new Error("Este grupo não está mais disponível.");
    if (
      contactIds.some(
        (contactId) => typeof contactId !== "string" || !contactId,
      )
    )
      throw new Error("Há um contato inválido na seleção.");
    return groups.map((group) =>
      group.id === id
        ? { ...group, contactIds: [...new Set(contactIds)] }
        : group,
    );
  });
}
export function deleteGroup(id: string): Promise<ContactGroup[]> {
  return change((groups) => groups.filter((group) => group.id !== id));
}

export function removeContactFromGroups(id: string): Promise<ContactGroup[]> {
  return change((groups) =>
    groups.map((group) => ({
      ...group,
      contactIds: group.contactIds.filter((contactId) => contactId !== id),
    })),
  );
}
