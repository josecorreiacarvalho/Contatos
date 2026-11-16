import type { ComponentProps } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors, fonts } from "../lib/theme";

type Props = {
  title: string;
  subtitle: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  description: string;
};
export function PreviewScreen({ title, subtitle, icon, description }: Props) {
  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View>
          <Text style={styles.eyebrow}>CONTATOS</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <View style={styles.card}>
          <Ionicons name={icon} size={38} color={colors.accent} />
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.body}>{description}</Text>
          <Text style={styles.note}>Prévia do visual</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "transparent",
  },
  content: {
    padding: 20,
    paddingTop: 22,
    gap: 26,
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
    padding: 22,
    gap: 12,
    borderRadius: 22,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 18,
  },
  body: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 22,
  },
  note: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 11,
    marginTop: 4,
  },
});
