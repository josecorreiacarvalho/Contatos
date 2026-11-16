import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import Constants from "expo-constants";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  getPermissionsAsync,
  requestPermissionsAsync,
  type ContactsPermissionResponse,
} from "expo-contacts";
import { colors, fonts } from "../../lib/theme";

const guides = [
  {
    title: "Contatos e busca",
    text: "Busque pelo nome, mesmo sem acento, ou por parte do telefone. O botão de atualizar recarrega a agenda. Toque em uma pessoa para ver todos os números cadastrados.",
  },
  {
    title: "Criar e editar",
    text: "O botão da pessoa com + cria um contato. No card individual, Editar permite mudar nome, telefones e os rótulos, como Celular ou IFET. Toque em Salvar para gravar. Cancelar descarta as alterações. Foto, e-mails e outros dados existentes são mantidos.",
  },
  {
    title: "Ligar e WhatsApp",
    text: "Ligar abre o aplicativo Telefone para você confirmar a chamada. No WhatsApp, confira o número completo com código do país e DDD antes de abrir. Números brasileiros com DDD recebem a sugestão +55. A conversa só é aberta; nenhuma mensagem é enviada automaticamente.",
  },
  {
    title: "Favoritos",
    text: "Abra uma pessoa e toque em Favoritar. Ela aparecerá na aba Favoritos. Para desfazer, use Remover dos favoritos. A estrela é salva na própria agenda do Android, incluindo os favoritos que já existiam.",
  },
  {
    title: "Grupos",
    text: "Na aba Grupos, toque em + para criar. Abra o grupo, escolha os contatos e salve a seleção. O lápis renomeia e a lixeira exclui somente o grupo. Uma pessoa pode estar em vários grupos. Essa organização fica salva neste app; não são os rótulos do Google. Desinstalar ou limpar os dados do app remove os grupos locais.",
  },
  {
    title: "Teclado",
    text: "Digite o número e toque em Ligar para abrir o discador. Segure 0 para inserir + no começo do número. Toque em apagar para retirar um caractere ou segure para limpar tudo.",
  },
  {
    title: "Excluir contato",
    text: "No card da pessoa, toque em Excluir e confira o nome na confirmação. Essa ação exclui da agenda do celular e poderá sincronizar com a conta Google e outros aparelhos. Cancelar mantém o contato. Excluir uma pessoa é diferente de removê-la de um grupo.",
  },
  {
    title: "Contas e permissões",
    text: "Autorize o acesso à agenda para carregar os contatos. Alguns contatos de contas ou diretórios são somente leitura. O editor interno não tem seletor de conta nesta versão; confira onde os contatos novos foram salvos antes de contar com a sincronização. O app usa o Telefone do Android para chamadas e não substitui a tela de chamada.",
  },
];

export default function SettingsScreen() {
  const [access, setAccess] = useState<ContactsPermissionResponse | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let ticket = revision;
      const check = async () => {
        const current = ++ticket;
        try {
          if (Platform.OS === "web")
            throw new Error(
              "Confira as permissões pelo aplicativo no celular.",
            );
          const permission = await getPermissionsAsync();
          if (active && current === ticket) {
            setAccess(permission);
            setError(null);
          }
        } catch (reason) {
          if (active && current === ticket) {
            setAccess(null);
            setError(
              reason instanceof Error
                ? reason.message
                : "Não foi possível conferir o acesso.",
            );
          }
        } finally {
          if (active && current === ticket) setChecking(false);
        }
      };
      void check();
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") void check();
      });
      return () => {
        active = false;
        ticket++;
        sub.remove();
      };
    }, [revision]),
  );

  const refresh = () => {
    setChecking(true);
    setRevision((value) => value + 1);
  };
  const openSettings = () => {
    void Linking.openSettings().catch(() =>
      Alert.alert(
        "Permissões",
        "Abra as configurações do Android e confira a permissão de Contatos para este aplicativo.",
      ),
    );
  };
  const authorize = async () => {
    if (checking) return;
    setChecking(true);
    try {
      const permission = await requestPermissionsAsync();
      setAccess(permission);
      setError(null);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível solicitar acesso.",
      );
    } finally {
      setChecking(false);
    }
  };
  const status = checking
    ? "Conferindo acesso…"
    : access?.granted
      ? access.accessPrivileges === "limited"
        ? "Acesso aos contatos selecionados"
        : "Contatos autorizados"
      : access
        ? "Acesso ainda não autorizado"
        : "Acesso não conferido";

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <View style={styles.content}>
        <View style={{ marginTop: 40 }}>
          <Text style={styles.eyebrow}>CONTATOS</Text>
          <Text style={styles.title}>Ajustes</Text>
          <Text style={styles.subtitle}>Sua agenda, do seu jeito.</Text>
        </View>
        <View style={[styles.card, { marginTop: 30 }]}>
          <View style={styles.row}>
            <Ionicons
              name="shield-checkmark-outline"
              size={26}
              color={colors.accent}
            />
            <Text style={styles.cardTitle}>Acesso à agenda</Text>
            {checking && <ActivityIndicator color={colors.accent} />}
          </View>
          <Text style={styles.body}>{status}</Text>
          {!!error && <Text style={styles.body}>{error}</Text>}
          <View style={styles.permissionActions}>
            <Pressable
              accessibilityRole="button"
              disabled={checking}
              onPress={
                !access?.granted && access?.canAskAgain
                  ? () => void authorize()
                  : openSettings
              }
              style={[styles.permissionMain, checking && styles.disabled]}
            >
              <Text style={styles.link}>
                {!access?.granted && access?.canAskAgain
                  ? "Autorizar acesso"
                  : "Permissões no Android"}
              </Text>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Conferir acesso novamente"
              disabled={checking}
              onPress={refresh}
              style={[styles.refresh, checking && styles.disabled]}
            >
              <Ionicons
                name="refresh-outline"
                size={21}
                color={colors.accent}
              />
            </Pressable>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => setHelpOpen(true)}
          style={styles.card}
        >
          <View style={styles.row}>
            <Ionicons
              name="help-circle-outline"
              size={26}
              color={colors.accent}
            />
            <Text style={styles.cardTitle}>Como usar</Text>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </View>
        </Pressable>
        <View style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="people-outline" size={26} color={colors.accent} />
            <Text style={styles.cardTitle}>Sobre o aplicativo</Text>
          </View>
          <Text style={styles.body}>
            Contatos · versão {Constants.expoConfig?.version ?? "1.0.0"}
          </Text>
          <Text style={styles.body}>Sua agenda pessoal, sem anúncios.</Text>
        </View>
        <View style={styles.profile}>
          <View style={styles.profileText}>
            <Text style={styles.role}>Desenvolvido por</Text>
            <Text style={styles.name}>José C Carvalho</Text>
            <Image
              source={require("../../assets/images/rubrica-dark.png")}
              style={styles.signature}
              resizeMode="contain"
            />
          </View>
          <Image
            source={require("../../assets/images/foto-jose.png")}
            style={styles.photo}
            resizeMode="cover"
          />
        </View>
      </View>
      <Modal
        visible={helpOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setHelpOpen(false)}
      >
        <View style={styles.overlay}>
          <SafeAreaView
            style={styles.helpSafe}
            edges={["top", "bottom", "left", "right"]}
          >
            <View style={styles.helpPanel}>
              <View style={styles.helpHeader}>
                <Text style={styles.cardTitle}>Como usar</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Fechar instruções"
                  onPress={() => setHelpOpen(false)}
                  style={styles.close}
                >
                  <Ionicons name="close" size={25} color={colors.text} />
                </Pressable>
              </View>
              <ScrollView
                contentContainerStyle={styles.helpContent}
                showsVerticalScrollIndicator={false}
              >
                {guides.map((guide) => {
                  const open = guide.title === expanded;
                  return (
                    <View key={guide.title} style={styles.card}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ expanded: open }}
                        onPress={() => setExpanded(open ? null : guide.title)}
                        style={styles.guideHeading}
                      >
                        <Text style={styles.cardTitle}>{guide.title}</Text>
                        <Ionicons
                          name={open ? "chevron-up" : "chevron-down"}
                          size={20}
                          color={colors.muted}
                        />
                      </Pressable>
                      {open && <Text style={styles.body}>{guide.text}</Text>}
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "transparent",
  },
  content: {
    flex: 1,
    padding: 16,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 12,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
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
  card: {
    padding: 12,
    gap: 7,
    borderRadius: 22,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  cardTitle: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 16,
  },
  body: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 22,
  },
  profile: {
    padding: 12,
    borderRadius: 22,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  profileText: {
    flex: 1,
    minWidth: 0,
  },
  role: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
  },
  name: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 16,
    marginTop: 8,
  },
  signature: {
    width: "100%",
    maxWidth: 120,
    height: 48,
    marginTop: 4,
  },
  photo: {
    width: 88,
    maxWidth: 96,
    aspectRatio: 0.76,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  link: {
    flexShrink: 1,
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  permissionActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  permissionMain: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  refresh: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.card,
  },
  disabled: {
    opacity: 0.5,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
  },
  helpSafe: {
    padding: 18,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    flexShrink: 1,
  },
  helpPanel: {
    flexShrink: 1,
    maxHeight: "100%",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#354958",
    overflow: "hidden",
  },
  helpHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 18,
    paddingRight: 8,
    paddingVertical: 8,
  },
  close: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  helpContent: {
    padding: 14,
    gap: 12,
  },
  guideHeading: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44,
    gap: 10,
  },
});
