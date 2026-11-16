import { Contact, ContactField, ContactsSortOrder } from "expo-contacts";

import { loadWhatsAppLabels, restoreWhatsAppLabel } from "./whatsappLabels";

const fields = [
  ContactField.FULL_NAME,
  ContactField.PHONES,
  ContactField.THUMBNAIL,
  ContactField.IMAGE,
  ContactField.IS_FAVOURITE,
] as const;

export type ContactItem = {
  id: string;
  name: string;
  phones: {
    label: string;
    number: string;
  }[];
  image: string | null;
  favorite: boolean;
  imageVersion?: number;
};

export function normalizeName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

export function matchesContact(contact: ContactItem, query: string): boolean {
  const term = normalizeName(query.trim());

  if (!term) return true;

  if (normalizeName(contact.name).includes(term)) {
    return true;
  }

  const digits = term.replace(/\D/g, "");

  return (
    digits.length > 0 &&
    /^[\d\s()+.\-]+$/.test(term) &&
    contact.phones.some((phone) =>
      phone.number.replace(/\D/g, "").includes(digits),
    )
  );
}

export function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0])
      .join("")
      .toLocaleUpperCase("pt-BR") || "?"
  );
}

export async function loadContacts(
  isCurrent: () => boolean,
): Promise<ContactItem[]> {
  const whatsappLabels = await loadWhatsAppLabels();

  if (!isCurrent()) return [];

  const imageVersion = Date.now();
  const collected = new Map<string, ContactItem>();
  let offset = 0;

  while (isCurrent()) {
    const page = await Contact.getAllDetails(fields, {
      limit: 250,
      offset,
      sortOrder: ContactsSortOrder.GivenName,
    });

    if (!isCurrent()) return [];

    for (const item of page) {
      const phones = item.phones.flatMap((phone) =>
        phone.number?.trim()
          ? [
              {
                label: phone.label || "Telefone",
                number: phone.number,
              },
            ]
          : [],
      );

      collected.set(item.id, {
        id: item.id,
        name: item.fullName?.trim() || phones[0]?.number || "Sem nome",
        phones: phones
          .map((phone) => restoreWhatsAppLabel(item.id, phone, whatsappLabels))
          .filter((phone, index, all) => {
            const number = phone.number.replace(/\D/g, "");
            const label = phone.label.trim().toLocaleLowerCase("pt-BR");

            return (
              all.findIndex(
                (other) =>
                  other.number.replace(/\D/g, "") === number &&
                  other.label.trim().toLocaleLowerCase("pt-BR") === label,
              ) === index
            );
          }),
        image: item.image || item.thumbnail || null,
        imageVersion,
        favorite: item.isFavourite === true,
      });
    }

    if (page.length < 250) break;

    offset += page.length;
  }

  return [...collected.values()].sort(
    (a, b) =>
      a.name.localeCompare(b.name, "pt-BR", {
        sensitivity: "base",
        numeric: true,
      }) || a.id.localeCompare(b.id),
  );
}

export async function setContactFavorite(
  id: string,
  favorite: boolean,
): Promise<void> {
  const saved = await new Contact(id).setIsFavourite(favorite);

  if (!saved) {
    throw new Error("O Android não confirmou a alteração deste contato.");
  }
}
