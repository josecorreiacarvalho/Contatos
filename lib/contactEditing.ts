import {
  Contact,
  ContactField,
  type ContactPatch,
  type ExistingPhone,
} from "expo-contacts";

import { backupBeforeEdit } from "./contactBackup";

import {
  loadWhatsAppLabels,
  restoreWhatsAppLabel,
  saveWhatsAppLabels,
} from "./whatsappLabels";

const fields = [
  ContactField.GIVEN_NAME,
  ContactField.MIDDLE_NAME,
  ContactField.FAMILY_NAME,
  ContactField.PHONES,
  ContactField.IMAGE,
] as const;

export type EditorPhone = {
  key: string;
  id?: string;
  label: string;
  number: string;
};

export type ContactDraft = {
  givenName: string;
  middleName: string;
  familyName: string;
  phones: EditorPhone[];
  image: string | null;
};

type Snapshot = {
  givenName: string | null;
  middleName: string | null;
  familyName: string | null;
  phones: ExistingPhone[];
  image: string | null;
};

export type EditorSession = {
  id?: string;
  baseline?: Snapshot;
  initialPhones?: EditorPhone[];
  draft: ContactDraft;
};

export function normalizePhoneLabel(value: string): string {
  const label = value.trim();

  const known: Record<string, string> = {
    celular: "mobile",
    mobile: "mobile",
    casa: "home",
    home: "home",
    trabalho: "work",
    work: "work",
    outro: "other",
    other: "other",
    principal: "main",
    main: "main",
    whatsapp: "WhatsApp",
  };

  return known[label.toLocaleLowerCase("pt-BR")] ?? (label || "other");
}

let serial = 0;

export function newPhone(): EditorPhone {
  return {
    key: `new-${++serial}`,
    label: "mobile",
    number: "",
  };
}

export function newContactSession(): EditorSession {
  return {
    draft: {
      givenName: "",
      middleName: "",
      familyName: "",
      phones: [newPhone()],
      image: null,
    },
  };
}

export async function loadContactSession(
  id: string,
): Promise<EditorSession> {
  const details = await new Contact(id).getDetails(fields);
  const whatsappLabels = await loadWhatsAppLabels();

  const baseline: Snapshot = {
    givenName: details.givenName ?? null,
    middleName: details.middleName ?? null,
    familyName: details.familyName ?? null,
    image: details.image ?? null,
    phones: details.phones.map((phone) => ({ ...phone })),
  };

  const phones: EditorPhone[] = baseline.phones.map((phone) => ({
    key: phone.id,
    id: phone.id,
    number: phone.number ?? "",
    label:
      restoreWhatsAppLabel(id, phone, whatsappLabels).label ?? "",
  }));

  return {
    id,
    baseline,
    initialPhones: phones.map((phone) => ({ ...phone })),
    draft: {
      givenName: baseline.givenName ?? "",
      middleName: baseline.middleName ?? "",
      familyName: baseline.familyName ?? "",
      image: baseline.image,
      phones,
    },
  };
}

function phoneSignature(
  phones: { id?: string; label?: string; number?: string }[],
): string {
  return JSON.stringify(
    phones
      .map((phone) => ({
        id: phone.id ?? "",
        label: phone.label ?? "",
        number: phone.number ?? "",
      }))
      .sort(
        (a, b) =>
          a.id.localeCompare(b.id) ||
          a.number.localeCompare(b.number) ||
          a.label.localeCompare(b.label),
      ),
  );
}

export async function saveContactSession(
  session: EditorSession,
): Promise<string> {
  const { draft, id, baseline, initialPhones } = session;

  const names = {
    givenName: draft.givenName.trim(),
    middleName: draft.middleName.trim(),
    familyName: draft.familyName.trim(),
  };

  const activePhones = draft.phones.filter(
    (phone) => phone.id || phone.number.trim(),
  );

  const phones = activePhones.map((phone) => ({
    ...(phone.id ? { id: phone.id } : {}),
    label: normalizePhoneLabel(phone.label),
    number: phone.number.trim(),
  }));

  if (!id) {
    if (
      !Object.values(names).some(Boolean) &&
      !phones.some((phone) => phone.number)
    ) {
      throw new Error("Preencha um nome ou telefone.");
    }

    const contact = await Contact.create({
      ...names,
      ...(draft.image ? { image: draft.image } : {}),
      phones: phones
        .filter((phone) => phone.number)
        .map(({ label, number }) => ({ label: label.toLowerCase() === "whatsapp" ? "mobile" : label, number })),
    });

    await saveWhatsAppLabels(contact.id, draft.phones);
    return contact.id;
  }

  if (!baseline) {
    throw new Error("Reabra a edição deste contato.");
  }

  const patch: ContactPatch = {};

  if (draft.image !== baseline.image) {
    patch.image = draft.image;
  }

  for (const key of [
    "givenName",
    "middleName",
    "familyName",
  ] as const) {
    if (draft[key] !== (baseline[key] ?? "")) {
      patch[key] = names[key] || null;
    }
  }

  const draftChangedPhones =
    phoneSignature(activePhones) !==
    phoneSignature(initialPhones ?? baseline.phones);

  if (draftChangedPhones) {
    if (phones.some((phone) => !phone.number)) {
      throw new Error(
        "Preencha o telefone ou use a lixeira para removê-lo.",
      );
    }

  }

  const originalById = new Map(baseline.phones.map(phone => [phone.id, phone]));
  const initialById = new Map((initialPhones ?? baseline.phones).map(phone => [phone.id, phone]));
  const ids = activePhones.flatMap(phone => phone.id ? [phone.id] : []);
  if (new Set(ids).size !== ids.length || ids.some(phoneId => !originalById.has(phoneId))) {
    throw new Error("Os identificadores dos telefones mudaram. Cancele e reabra o contato.");
  }
  const removed = baseline.phones.filter(phone => !ids.includes(phone.id));
  const added = activePhones.filter(phone => !phone.id);
  const changed = activePhones.flatMap(phone => {
    if (!phone.id) return [];
    const original = originalById.get(phone.id)!;
    const initial = initialById.get(phone.id);
    // The WhatsApp marker belongs to this app and must not rewrite provider-owned labels.
    const whatsapp = phone.label.trim().toLowerCase() === 'whatsapp';
    const labelChanged = phone.label !== (initial?.label ?? original.label ?? '');
    const label = whatsapp || !labelChanged ? original.label : normalizePhoneLabel(phone.label);
    const number = phone.number.trim();
    return number !== (original.number ?? '') || label !== original.label
      ? [{...original,number,...(label === undefined ? {} : {label})}]
      : [];
  });
  const hasPhoneWrites = changed.length > 0 || added.length > 0 || removed.length > 0;

  if (!Object.keys(patch).length && !hasPhoneWrites) {
    await saveWhatsAppLabels(id, draft.phones);
    return id;
  }

  const contact = new Contact(id);
  const latest = await contact.getDetails(fields);

  if (
    "image" in patch &&
    (latest.image ?? null) !== baseline.image
  ) {
    throw new Error(
      "A foto mudou fora do editor. Cancele e reabra o contato.",
    );
  }

  for (const key of [
    "givenName",
    "middleName",
    "familyName",
  ] as const) {
    if (
      key in patch &&
      (latest[key] ?? "") !== (baseline[key] ?? "")
    ) {
      throw new Error(
        "Este contato foi alterado fora do editor. Cancele e abra novamente para carregar os dados atuais.",
      );
    }
  }

  if (
    hasPhoneWrites &&
    phoneSignature(latest.phones) !==
      phoneSignature(baseline.phones)
  ) {
    throw new Error(
      "Os telefones deste contato foram alterados fora do editor. Cancele e abra novamente.",
    );
  }

  // Keep the latest pre-edit values before the first system write. No automatic rollback
  // is attempted: it could overwrite a concurrent sync change.
  await backupBeforeEdit(id, latest);
  let started = false;
  try {
    if (Object.keys(patch).length) {
      started = true;
      const result: unknown = await contact.patch(patch);
      if (result === false) throw new Error("O Android não confirmou a alteração.");
    }
    // Never send a replacement phones array to Contact.patch. Each write is scoped
    // to one data-row ID, and deletion happens only for rows removed in this editor.
    const addedRecords: {id:string;number:string}[] = [];
    for (const phone of added) {
      started = true;
      const phoneId = await contact.addPhone({
        number: phone.number.trim(),
        label: phone.label.trim().toLowerCase() === 'whatsapp' ? 'mobile' : normalizePhoneLabel(phone.label),
      });
      addedRecords.push({id:phoneId,number:phone.number.trim()});
    }
    for (const phone of changed) {
      started = true;
      const result: unknown = await contact.updatePhone(phone);
      if (result === false) throw new Error("Um telefone pode pertencer a uma conta somente leitura.");
    }
    // Check additions/updates before allowing any explicitly requested removal.
    let savedPhones = await contact.getPhones();
    for (const phone of [...changed,...addedRecords]) {
      if (!savedPhones.some(saved => saved.id === phone.id && saved.number === phone.number))
        throw new Error("O Android não manteve um telefone alterado. Nenhuma exclusão posterior foi executada.");
    }
    for (const phone of removed) {
      started = true;
      const result: unknown = await contact.deletePhone(phone);
      if (result === false) throw new Error("O Android não confirmou a remoção de um telefone.");
    }
    savedPhones = await contact.getPhones();
    const kept = baseline.phones.filter(phone => !removed.some(deleted => deleted.id === phone.id));
    for (const phone of kept) {
      const expected = changed.find(updated => updated.id === phone.id) ?? phone;
      if (!savedPhones.some(saved => saved.id === expected.id && saved.number === expected.number))
        throw new Error("Um telefone não apareceu na conferência final. A cópia anterior foi preservada.");
    }
    if (removed.some(phone => savedPhones.some(saved => saved.id === phone.id)))
      throw new Error("Um telefone não pode ser removido nesta conta. Reabra o contato para conferir.");
    if ('image' in patch && patch.image === null) {
      const saved = await contact.getDetails([ContactField.IMAGE]);
      if (saved.image) throw new Error("O Android ainda fornece uma foto para este contato. Ele pode ter fotos vinculadas a outra conta.");
    }
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : String(reason);
    throw new Error(started
      ? `${message} Reabra o contato para conferir o que foi aplicado. Uma cópia local dos dados anteriores foi guardada.`
      : message);
  }

  await saveWhatsAppLabels(id, draft.phones);
  return id;
}

export async function deleteContact(id: string): Promise<void> {
  if (!id) {
    throw new Error("Contato inválido.");
  }

  const result: unknown = await new Contact(id).delete();

  if (result === false) {
    throw new Error(
      "O Android não confirmou a exclusão deste contato.",
    );
  }
}