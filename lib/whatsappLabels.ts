import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "@contatos/whatsapp-labels-v1";

type Phone = {
  label?: string;
  number?: string;
};

type Labels = Record<string, string[]>;

const digits = (value: string) => value.replace(/\D/g, "");

export async function loadWhatsAppLabels(): Promise<Labels> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return {};

  const parsed: unknown = JSON.parse(raw);

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Não foi possível ler as marcações de WhatsApp.");
  }

  const labels: Labels = {};

  for (const [id, numbers] of Object.entries(parsed)) {
    if (Array.isArray(numbers)) {
      labels[id] = numbers.filter(
        (number): number is string => typeof number === "string",
      );
    }
  }

  return labels;
}

export function restoreWhatsAppLabel<T extends Phone>(
  id: string,
  phone: T,
  labels: Labels,
): T {
  const number = digits(phone.number ?? "");

  return number && labels[id]?.includes(number)
    ? { ...phone, label: "WhatsApp" }
    : phone;
}

let pending: Promise<void> = Promise.resolve();

export function saveWhatsAppLabels(id: string, phones: Phone[]) {
  const numbers = [
    ...new Set(
      phones
        .filter(
          (phone) =>
            phone.label?.trim().toLowerCase() === "whatsapp",
        )
        .map((phone) => digits(phone.number ?? ""))
        .filter(Boolean),
    ),
  ];

  const save = pending.then(async () => {
    const labels = await loadWhatsAppLabels();

    if (numbers.length) labels[id] = numbers;
    else delete labels[id];

    await AsyncStorage.setItem(KEY, JSON.stringify(labels));
  });

  pending = save.catch(() => {});
  return save;
}