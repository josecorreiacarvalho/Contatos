import { latestBackupText } from "../lib/contactBackup";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image as ContactImage } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors, fonts } from "../lib/theme";
import {
  loadContactSession,
  newContactSession,
  newPhone,
  saveContactSession,
  type ContactDraft,
  type EditorSession,
} from "../lib/contactEditing";
import { useAlertaPersonalizado } from "./AlertaPersonalizado";

type Props = {
  id?: string;
  onCancel: () => void;
  onSaved: (id: string) => void;
};
const labels: Record<string, string> = {
  mobile: "Celular",
  home: "Casa",
  work: "Trabalho",
  other: "Outro",
  main: "Principal",
};

export function ContactEditor({ id, onCancel, onSaved }: Props) {
  const { alert, alerta } = useAlertaPersonalizado();
  const [session, setSession] = useState<EditorSession | null>(() =>
    id ? null : newContactSession(),
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    void loadContactSession(id)
      .then((value) => {
        if (active) setSession(value);
      })
      .catch((reason) => {
        if (active)
          setLoadError(
            reason instanceof Error
              ? reason.message
              : "Não foi possível carregar este contato.",
          );
      });
    return () => {
      active = false;
    };
  }, [id]);

  const update = (edit: (draft: ContactDraft) => ContactDraft) =>
    setSession((current) =>
      current ? { ...current, draft: edit(current.draft) } : current,
    );
const choosePhoto = async () => {
if (!session || lock.current) return;
lock.current = true;
setSaving(true);
try {
const result = await ImagePicker.launchImageLibraryAsync({
mediaTypes: ["images"],
allowsEditing: true,
aspect: [1, 1],
quality: 0.8,
});
if (!result.canceled) {
const image = result.assets[0]?.uri;
if (image) update((draft) => ({ ...draft, image }));
}
} catch {
alert("Foto do contato", "Não foi possível carregar a foto.");
} finally {
lock.current = false;
setSaving(false);
}
};

const save = async () => {
    if (!session || lock.current) return;
    lock.current = true;
    setSaving(true);
    try {
      const savedId = await saveContactSession(session);
      onSaved(savedId);
    } catch (reason) {
      alert(
        "Salvar contato",
        reason instanceof Error
          ? reason.message
          : "Não foi possível salvar. Confira a permissão de Contatos.",
      );
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };
  const cancel = () => {
    if (!lock.current) onCancel();
  };

  return (
    <Modal visible animationType="slide" transparent onRequestClose={cancel}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <SafeAreaView
          style={styles.safe}
          edges={["top", "bottom", "left", "right"]}
        >
          <View style={styles.panel}>
            <View style={styles.header}>
              <Text style={styles.title}>
                {id ? "Editar contato" : "Novo contato"}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancelar edição"
                disabled={saving}
                onPress={cancel}
                style={styles.close}
              >
                <Ionicons name="close" size={25} color={colors.text} />
              </Pressable>
            </View>
            {loadError ? (
              <View style={styles.empty}>
                <Text style={styles.body}>{loadError}</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={cancel}
                  style={styles.button}
                >
                  <Text style={styles.buttonText}>Voltar</Text>
                </Pressable>
              </View>
            ) : !session ? (
              <View style={styles.empty}>
                <ActivityIndicator color={colors.accent} />
                <Text style={styles.body}>Carregando contato…</Text>
              </View>
            ) : (
              <>
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.content}
                  showsVerticalScrollIndicator={false}
                >
                  <Text style={styles.body}>
                    {id
                      ? "Altere nome e telefones. Os outros dados do contato serão mantidos."
                      : "Preencha os dados para salvar na agenda do aparelho."}
                  </Text>
<View style={{ alignItems: "center", gap: 8, paddingVertical: 12 }}>
{session.draft.image ? (
<ContactImage cachePolicy="none" contentFit="cover" source={{ uri: session.draft.image }} style={{ width: 80, height: 80, borderRadius: 40 }} />
) : (
<Ionicons name="person-circle-outline" size={80} color={colors.text} />
)}
<Pressable accessibilityRole="button" disabled={saving} onPress={() => void choosePhoto()} style={styles.button}>
<Text style={styles.buttonText}>{session.draft.image ? "Trocar foto" : "Adicionar foto"}</Text>
</Pressable>
{session.draft.image && (
<Pressable accessibilityRole="button" disabled={saving} onPress={() => update((draft) => ({ ...draft, image: null }))} style={{ padding: 8 }}>
<Text style={[styles.body, { color: "#FFB4AB" }]}>Remover foto</Text>
</Pressable>
)}
</View>
{(
                    [
                      ["givenName", "Nome"],
                      ["middleName", "Nome do meio"],
                      ["familyName", "Sobrenome"],
                    ] as const
                  ).map(([field, label]) => (
                    <View key={field} style={styles.field}>
                      <Text style={styles.label}>{label}</Text>
                      <TextInput
                        accessibilityLabel={label}
                        value={session.draft[field]}
                        onChangeText={(value) =>
                          update((draft) => ({ ...draft, [field]: value }))
                        }
                        editable={!saving}
                        style={styles.input}
                        maxLength={120}
                        autoCapitalize="words"
                        autoCorrect={false}
                      />
                    </View>
                  ))}
                  <Text style={styles.section}>TELEFONES</Text>
                  {session.draft.phones.map((phone) => (
                    <View style={styles.field} key={phone.key}>
                      <Text style={styles.label}>Tipo ou nome do telefone</Text>
                      <TextInput
                        accessibilityLabel={`Tipo ou nome do telefone ${phone.number}`}
                        value={labels[phone.label] ?? phone.label}
                        onChangeText={(value) =>
                          update((draft) => ({
                            ...draft,
                            phones: draft.phones.map((item) =>
                              item.key === phone.key
                                ? { ...item, label: value }
                                : item,
                            ),
                          }))
                        }
                        editable={!saving}
                        style={styles.input}
                        placeholder="Celular, IFET, Biblioteca…"
                        placeholderTextColor={colors.muted}
                        maxLength={80}
                        autoCapitalize="sentences"
                      />
                      <View style={styles.phoneRow}>
                        <TextInput
                          accessibilityLabel={`Telefone ${labels[phone.label] ?? phone.label}`}
                          value={phone.number}
                          onChangeText={(value) =>
                            update((draft) => ({
                              ...draft,
                              phones: draft.phones.map((item) =>
                                item.key === phone.key
                                  ? { ...item, number: value }
                                  : item,
                              ),
                            }))
                          }
                          editable={!saving}
                          style={[styles.input, styles.flex]}
                          keyboardType="phone-pad"
                          placeholder="DDD e telefone"
                          placeholderTextColor={colors.muted}
                          maxLength={80}
                        />
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Remover telefone ${phone.number}`}
                          disabled={saving}
                          onPress={() => alert(
                            "Remover telefone?",
                            "O número só será removido do contato ao tocar em Salvar.",
                            [
                              { text: "Cancelar", style: "cancel" },
                              { text: "Remover", style: "destructive", onPress: () => update((draft) => ({
                                ...draft,
                                phones: draft.phones.filter((item) => item.key !== phone.key),
                              })) },
                            ],
                          )}
                          style={styles.close}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={22}
                            color="#FDA4AF"
                          />
                        </Pressable>
                      </View>
                    </View>
                  ))}
                  <Pressable
                    accessibilityRole="button"
                    disabled={saving}
                    onPress={() => {
                      const phone = newPhone();
                      update((draft) => ({
                        ...draft,
                        phones: [...draft.phones, phone],
                      }));
                    }}
                    style={styles.addButton}
                  >
                    <Ionicons name="add" size={21} color={colors.accent} />
                    <Text style={styles.buttonText}>Adicionar telefone</Text>
                  </Pressable>
                  {id && <Pressable accessibilityRole="button" disabled={saving} style={styles.addButton}
                    onPress={() => { void latestBackupText(id).then(text => alert("Cópia anterior · nome e telefones", text)).catch(() => alert("Cópia anterior", "Não foi possível ler a cópia local.")); }}>
                    <Ionicons name="time-outline" size={21} color={colors.accent}/>
                    <Text style={styles.buttonText}>Ver cópia anterior</Text>
                  </Pressable>}
                </ScrollView>
                <View style={styles.footer}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={saving}
                    onPress={cancel}
                    style={styles.cancel}
                  >
                    <Text style={styles.buttonText}>Cancelar</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={saving}
                    onPress={() => void save()}
                    style={[
                      styles.button,
                      styles.flex,
                      saving && styles.disabled,
                    ]}
                  >
                    {saving ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Ionicons name="save-outline" size={21} color="#FFFFFF" />
                    )}
                    <Text style={styles.buttonText}>
                      {saving ? "Salvando…" : "Salvar"}
                    </Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
           </SafeAreaView>
      </KeyboardAvoidingView>

      {alerta}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  safe: {
    flex: 1,
    padding: 12,
  },
  panel: {
    flex: 1,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    backgroundColor: "#354958",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 18,
    paddingRight: 8,
    paddingVertical: 8,
    gap: 8,
  },
  title: {
    flexShrink: 1,
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 20,
  },
  close: {
    minWidth: 44,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    padding: 18,
    paddingTop: 6,
    gap: 16,
  },
  body: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 20,
  },
  field: {
    gap: 6,
  },
  label: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  input: {
    minHeight: 48,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  section: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 11,
    letterSpacing: 1.5,
    marginTop: 4,
  },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  addButton: {
    minHeight: 46,
    padding: 10,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.card,
  },
  buttonText: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
  },
  cancel: {
    minHeight: 48,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  button: {
    minHeight: 48,
    padding: 12,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#547E9D",
  },
  empty: {
    padding: 24,
    gap: 18,
  },
  disabled: {
    opacity: 0.5,
  },
});
