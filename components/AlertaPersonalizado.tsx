import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type AlertButton,
} from "react-native";

import { colors, fonts } from "../lib/theme";

type Alerta = {
  titulo: string;
  mensagem: string;
  botoes: AlertButton[];
};

export function useAlertaPersonalizado() {
  const [dados, setDados] = useState<Alerta | null>(null);

  const alert = (
    titulo: string,
    mensagem = "",
    botoes: AlertButton[] = [{ text: "OK" }]
  ) => {
    setDados({ titulo, mensagem, botoes });
  };

  const fechar = () => setDados(null);

  const alerta = (
    <Modal
      transparent
      visible={dados !== null}
      animationType="fade"
      onRequestClose={fechar}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.titulo}>
            {dados?.titulo}
          </Text>

          <ScrollView style={styles.conteudo}>
            <Text style={styles.mensagem}>
              {dados?.mensagem}
            </Text>
          </ScrollView>

          <View style={styles.botoes}>
            {dados?.botoes.map((botao, index) => (
              <Pressable
                key={index}
                accessibilityRole="button"
                style={[
                  styles.botao,
                  botao.style === "cancel"
                    ? styles.cancelar
                    : botao.style === "destructive"
                      ? styles.excluir
                      : styles.confirmar,
                ]}
                onPress={() => {
                  fechar();
                  botao.onPress?.();
                }}
              >
                <Text style={styles.textoBotao}>
                  {botao.text ?? "OK"}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );

  return { alert, alerta };
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },

  card: {
    width: "100%",
    maxWidth: 400,
    maxHeight: "85%",
    backgroundColor: "#354958",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
    gap: 14,
  },

  titulo: {
    fontFamily: fonts.semibold,
    fontSize: 19,
    color: colors.text,
  },

  conteudo: {
    flexGrow: 0,
    flexShrink: 1,
  },

  mensagem: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 22,
    color: colors.text,
  },

  botoes: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 6,
  },

  botao: {
    flexGrow: 1,
    minHeight: 44,
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  cancelar: {
    backgroundColor: "rgba(255,255,255,0.10)",
  },

  confirmar: {
    backgroundColor: "#547E9D",
  },

  excluir: {
    backgroundColor: "#B94D5C",
  },

  textoBotao: {
    color: "#FFFFFF",
    fontFamily: fonts.medium,
    fontSize: 12,
    textAlign: "center",
  },
});