import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  getPermissionsAsync,
  requestPermissionsAsync,
  type ContactsPermissionResponse,
} from "expo-contacts";
import { ContactsListScreen } from "./ContactsListScreen";
import { colors, fonts } from "../lib/theme";
import {
  initials,
  loadContacts,
  matchesContact,
  type ContactItem,
} from "../lib/contacts";
import {
  createGroup,
  deleteGroup,
  getGroups,
  renameGroup,
  setGroupContacts,
  subscribeGroups,
  type ContactGroup,
} from "../lib/groups";

export function GroupsScreen() {
  const [groups, setGroups] = useState<ContactGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = groups.find((group) => group.id === selectedId) ?? null;
  const [nameDialog, setNameDialog] = useState<{ id?: string } | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const epoch = useRef(0);
  const [pickerId, setPickerId] = useState<string | null>(null);
  const [people, setPeople] = useState<ContactItem[]>([]);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [pickerBusy, setPickerBusy] = useState(false);
  const [pickerLoaded, setPickerLoaded] = useState(false);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [permission, setPermission] =
    useState<ContactsPermissionResponse | null>(null);
  const pickerTicket = useRef(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let ticket = revision;
      const reload = () => {
        const current = ++ticket;
        const currentEpoch = epoch.current;
        void getGroups()
          .then((result) => {
            if (
              active &&
              current === ticket &&
              currentEpoch === epoch.current
            ) {
              setGroups(result);
              setError(null);
            }
          })
          .catch(() => {
            if (active && current === ticket && currentEpoch === epoch.current)
              setError(
                "Não foi possível ler seus grupos. Tente novamente. Os dados salvos foram mantidos.",
              );
          })
          .finally(() => {
            if (active && current === ticket) setLoading(false);
          });
      };
      reload();
      const unsubscribe = subscribeGroups(reload);
      return () => {
        active = false;
        ticket++;
        pickerTicket.current++;
        unsubscribe();
      };
    }, [revision]),
  );

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (!selectedId) return false;
          setSelectedId(null);
          return true;
        },
      );
      return () => subscription.remove();
    }, [selectedId]),
  );

  const mutate = async (
    operation: () => Promise<ContactGroup[]>,
    after: () => void,
  ) => {
    if (lock.current) return;
    lock.current = true;
    epoch.current++;
    setSaving(true);
    try {
      setGroups(await operation());
      setError(null);
      after();
    } catch (reason) {
      Alert.alert(
        "Grupos",
        reason instanceof Error
          ? reason.message
          : "Não foi possível salvar. Tente novamente.",
      );
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };
  const closePicker = () => {
    if (lock.current) return;
    pickerTicket.current++;
    setPickerId(null);
    setPickerBusy(false);
  };
  const readPeople = async (request = false) => {
    const ticket = ++pickerTicket.current;
    const valid = () => ticket === pickerTicket.current;
    setPickerBusy(true);
    setPickerLoaded(false);
    setPickerError(null);
    setPermission(null);
    try {
      if (Platform.OS === "web")
        throw new Error("Abra no celular para escolher contatos da agenda.");
      const access = request
        ? await requestPermissionsAsync()
        : await getPermissionsAsync();
      if (!valid()) return;
      setPermission(access);
      if (!access.granted) {
        setPeople([]);
        return;
      }
      const result = await loadContacts(valid);
      if (valid()) {
        setPeople(result);
        setPickerLoaded(true);
      }
    } catch (reason) {
      if (valid())
        setPickerError(
          reason instanceof Error
            ? reason.message
            : "Não foi possível carregar a agenda.",
        );
    } finally {
      if (valid()) setPickerBusy(false);
    }
  };
  const choosePeople = () => {
    if (!selected || saving) return;
    setPickerId(selected.id);
    setChosen(new Set(selected.contactIds));
    setSearch("");
    setPeople([]);
    void readPeople();
  };
  const saveName = () => {
    if (!nameDialog) return;
    const id = nameDialog.id;
    void mutate(
      () => (id ? renameGroup(id, name) : createGroup(name)),
      () => setNameDialog(null),
    );
  };
  const savePeople = () => {
    if (!pickerId || !pickerLoaded || pickerBusy) return;
    const id = pickerId;
    void mutate(
      () => setGroupContacts(id, [...chosen]),
      () => {
        pickerTicket.current++;
        setPickerId(null);
      },
    );
  };
  const confirmDelete = () => {
    if (!selected || saving) return;
    const group = selected;
    Alert.alert(
      "Excluir grupo",
      `Excluir “${group.name}”? Os contatos continuam na agenda.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir grupo",
          style: "destructive",
          onPress: () =>
            void mutate(
              () => deleteGroup(group.id),
              () => setSelectedId(null),
            ),
        },
      ],
    );
  };
  const filtered = useMemo(
    () => people.filter((person) => matchesContact(person, search)),
    [people, search],
  );
  const missing = useMemo(() => {
    if (!pickerLoaded) return 0;
    const visibleIds = new Set(people.map((person) => person.id));
    return [...chosen].filter((id) => !visibleIds.has(id)).length;
  }, [chosen, people, pickerLoaded]);

  return (
    <View style={styles.screen}>
      {selected ? (
        <ContactsListScreen
          contactIds={selected.contactIds}
          title={selected.name}
          subtitle="Pessoas deste grupo"
          onBack={() => setSelectedId(null)}
          headerActions={
            <View style={styles.tools}>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={choosePeople}
                style={[styles.choose, saving && styles.disabled]}
              >
                <Ionicons
                  name="people-outline"
                  size={20}
                  color={colors.accent}
                />
                <Text style={styles.buttonText}>Escolher contatos</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Renomear grupo"
                disabled={saving}
                onPress={() => {
                  setName(selected.name);
                  setNameDialog({ id: selected.id });
                }}
                style={styles.iconButton}
              >
                <Ionicons
                  name="pencil-outline"
                  size={21}
                  color={colors.accent}
                />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Excluir grupo"
                disabled={saving}
                onPress={confirmDelete}
                style={styles.iconButton}
              >
                <Ionicons name="trash-outline" size={21} color="#FDA4AF" />
              </Pressable>
            </View>
          }
        />
      ) : (
        <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
          <View style={styles.header}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text style={styles.eyebrow}>CONTATOS</Text>
                <Text style={styles.title}>Grupos</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Criar grupo"
                disabled={loading || !!error || saving}
                onPress={() => {
                  setName("");
                  setNameDialog({});
                }}
                style={[
                  styles.iconButton,
                  (loading || !!error || saving) && styles.disabled,
                ]}
              >
                <Ionicons name="add" size={26} color={colors.accent} />
              </Pressable>
            </View>
            <Text style={styles.subtitle}>Cada pessoa no seu lugar.</Text>
          </View>
          {loading ? (
            <View style={styles.empty}>
              <ActivityIndicator color={colors.accent} />
              <Text style={styles.body}>Carregando grupos…</Text>
            </View>
          ) : error ? (
            <View style={styles.empty}>
              <Text style={styles.body}>{error}</Text>
              <Pressable
                accessibilityRole="button"
                style={styles.action}
                onPress={() => setRevision((value) => value + 1)}
              >
                <Text style={styles.buttonText}>Tentar novamente</Text>
              </Pressable>
            </View>
          ) : (
            <FlatList
              data={groups}
              keyExtractor={(group) => group.id}
              contentContainerStyle={styles.list}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.card}>
                  <Ionicons
                    name="albums-outline"
                    size={36}
                    color={colors.accent}
                  />
                  <Text style={styles.cardTitle}>Sua agenda organizada</Text>
                  <Text style={styles.body}>
                    Toque em + e crie um grupo, como Família, Amigos ou
                    Trabalho.
                  </Text>
                </View>
              }
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setSelectedId(item.id)}
                  style={({ pressed }) => [
                    styles.groupCard,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.groupIcon}>
                    <Ionicons
                      name="albums-outline"
                      size={26}
                      color={colors.accent}
                    />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.cardTitle}>{item.name}</Text>
                    <Text style={styles.body}>
                      {item.contactIds.length}{" "}
                      {item.contactIds.length === 1 ? "contato" : "contatos"}
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={21}
                    color={colors.muted}
                  />
                </Pressable>
              )}
              ListFooterComponent={
                <Text style={styles.localNote}>Grupos salvos neste app.</Text>
              }
            />
          )}
        </SafeAreaView>
      )}

      <Modal
        visible={nameDialog !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!saving) setNameDialog(null);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.overlay}
        >
          <SafeAreaView style={styles.dialogSafe}>
            <View style={styles.dialog}>
              <Text style={styles.cardTitle}>
                {nameDialog?.id ? "Renomear grupo" : "Novo grupo"}
              </Text>
              <TextInput
                accessibilityLabel="Nome do grupo"
                value={name}
                onChangeText={setName}
                maxLength={40}
                placeholder="Ex.: Família"
                placeholderTextColor={colors.muted}
                style={styles.nameInput}
                autoFocus
                editable={!saving}
                returnKeyType="done"
                onSubmitEditing={saveName}
              />
              <View style={styles.row}>
                <Pressable
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={() => setNameDialog(null)}
                  style={styles.cancel}
                >
                  <Text style={styles.buttonText}>Cancelar</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={saving || !name.trim()}
                  onPress={saveName}
                  style={[
                    styles.action,
                    styles.flex,
                    (saving || !name.trim()) && styles.disabled,
                  ]}
                >
                  <Text style={styles.buttonText}>
                    {saving ? "Salvando…" : "Salvar"}
                  </Text>
                </Pressable>
              </View>
            </View>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={pickerId !== null}
        transparent
        animationType="slide"
        onRequestClose={closePicker}
      >
        <SafeAreaView
          style={styles.pickerOverlay}
          edges={["top", "bottom", "left", "right"]}
        >
          <View style={styles.pickerPanel}>
            <View style={styles.pickerHeader}>
              <Text style={styles.cardTitle}>Escolher contatos</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancelar seleção"
                disabled={saving}
                onPress={closePicker}
                style={styles.close}
              >
                <Ionicons name="close" size={25} color={colors.text} />
              </Pressable>
            </View>
            {pickerBusy ? (
              <View style={styles.empty}>
                <ActivityIndicator color={colors.accent} />
                <Text style={styles.body}>Carregando agenda…</Text>
              </View>
            ) : pickerError ? (
              <View style={styles.empty}>
                <Text style={styles.body}>{pickerError}</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void readPeople()}
                  style={styles.action}
                >
                  <Text style={styles.buttonText}>Tentar novamente</Text>
                </Pressable>
              </View>
            ) : permission && !permission.granted ? (
              <View style={styles.empty}>
                <Text style={styles.body}>
                  Autorize o acesso para escolher pessoas da sua agenda.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  style={styles.action}
                  onPress={() => {
                    if (permission.canAskAgain) void readPeople(true);
                    else
                      void Linking.openSettings().catch(() =>
                        Alert.alert(
                          "Contatos",
                          "Confira a permissão de Contatos nas configurações do Android.",
                        ),
                      );
                  }}
                >
                  <Text style={styles.buttonText}>
                    {permission.canAskAgain
                      ? "Autorizar acesso"
                      : "Abrir configurações"}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void readPeople()}
                  style={styles.cancel}
                >
                  <Text style={styles.buttonText}>
                    Conferir acesso novamente
                  </Text>
                </Pressable>
              </View>
            ) : pickerLoaded ? (
              <>
                <View style={styles.pickerSearch}>
                  <Ionicons
                    name="search-outline"
                    size={20}
                    color={colors.muted}
                  />
                  <TextInput
                    accessibilityLabel="Buscar contatos para o grupo"
                    value={search}
                    onChangeText={setSearch}
                    placeholder="Buscar nome ou telefone"
                    placeholderTextColor={colors.muted}
                    style={styles.searchInput}
                    autoCorrect={false}
                  />
                </View>
                <Text style={styles.selectionCount}>
                  {chosen.size} selecionados
                </Text>
                {missing > 0 && (
                  <Text style={styles.missing}>
                    {missing}{" "}
                    {missing === 1
                      ? "contato indisponível será mantido"
                      : "contatos indisponíveis serão mantidos"}{" "}
                    no grupo.
                  </Text>
                )}
                <FlatList
                  data={filtered}
                  keyExtractor={(item) => item.id}
                  extraData={chosen}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                  style={styles.pickerList}
                  contentContainerStyle={styles.pickerListContent}
                  initialNumToRender={12}
                  maxToRenderPerBatch={12}
                  windowSize={7}
                  ListEmptyComponent={
                    <Text style={styles.body}>Nenhum contato encontrado.</Text>
                  }
                  renderItem={({ item }) => (
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{
                        checked: chosen.has(item.id),
                        disabled: saving,
                      }}
                      disabled={saving}
                      onPress={() =>
                        setChosen((current) => {
                          const next = new Set(current);
                          if (next.has(item.id)) next.delete(item.id);
                          else next.add(item.id);
                          return next;
                        })
                      }
                      style={styles.person}
                    >
                      <View style={styles.initialsBox}>
                        <Text style={styles.initials}>
                          {initials(item.name)}
                        </Text>
                      </View>
                      <View style={styles.flex}>
                        <Text style={styles.personName}>{item.name}</Text>
                        <Text style={styles.phone}>
                          {item.phones[0]?.number || "Sem telefone"}
                        </Text>
                      </View>
                      <Ionicons
                        name={
                          chosen.has(item.id) ? "checkbox" : "square-outline"
                        }
                        size={25}
                        color={colors.accent}
                      />
                    </Pressable>
                  )}
                />
              </>
            ) : null}
            <View style={styles.pickerFooter}>
              <Pressable
                accessibilityRole="button"
                disabled={saving || pickerBusy || !pickerLoaded}
                onPress={savePeople}
                style={[
                  styles.action,
                  (saving || pickerBusy || !pickerLoaded) && styles.disabled,
                ]}
              >
                <Text style={styles.buttonText}>
                  {saving ? "Salvando…" : "Salvar seleção"}
                </Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "transparent",
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  header: {
    paddingHorizontal: 12,
    padding: 20,
    paddingTop: 22,
    paddingBottom: 22,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  eyebrow: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 11,
    letterSpacing: 2,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 28,
    marginTop: 7,
  },
  subtitle: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 21,
    marginTop: 6,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  list: {
    paddingHorizontal: 12,
    paddingBottom: 24,
    gap: 12,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
  },
  card: {
    padding: 22,
    gap: 12,
    borderRadius: 22,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  groupCard: {
    padding: 16,
    gap: 13,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
  },
  groupIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: {
    flexShrink: 1,
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 17,
  },
  body: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 22,
  },
  tools: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 18,
  },
  choose: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 44,
    padding: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  buttonText: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 12,
    textAlign: "center",
  },
  empty: {
    padding: 24,
    gap: 16,
    alignItems: "center",
  },
  localNote: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    textAlign: "center",
    marginTop: 6,
  },
  overlay: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  dialogSafe: {
    padding: 20,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
  },
  dialog: {
    padding: 20,
    gap: 18,
    borderRadius: 22,
    backgroundColor: "#354958",
    borderWidth: 1,
    borderColor: colors.border,
  },
  nameInput: {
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
  cancel: {
    minHeight: 44,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  action: {
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: "#547E9D",
    alignItems: "center",
    justifyContent: "center",
  },
  pickerOverlay: {
    flex: 1,
    padding: 12,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  pickerPanel: {
    flex: 1,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#354958",
    overflow: "hidden",
  },
  pickerHeader: {
    paddingLeft: 18,
    paddingRight: 8,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  close: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  pickerSearch: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    marginHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    paddingVertical: 10,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  selectionCount: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    marginHorizontal: 18,
    marginVertical: 10,
  },
  missing: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginHorizontal: 18,
    marginBottom: 10,
  },
  pickerList: {
    flex: 1,
  },
  pickerListContent: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 8,
  },
  person: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  initialsBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(186,230,253,0.15)",
  },
  initials: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  personName: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  phone: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 3,
  },
  pickerFooter: {
    padding: 14,
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.75,
  },
});
