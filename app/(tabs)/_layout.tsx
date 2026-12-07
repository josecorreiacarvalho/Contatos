import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts } from "../../lib/theme";

const screens = [
  {
    name: "index",
    title: "Contatos",
    icon: "people",
    outline: "people-outline",
  },
  {
    name: "favoritos",
    title: "Favoritos",
    icon: "star",
    outline: "star-outline",
  },
  {
    name: "grupos",
    title: "Grupos",
    icon: "albums",
    outline: "albums-outline",
  },
  {
    name: "teclado",
    title: "Teclado",
    icon: "keypad",
    outline: "keypad-outline",
  },
  {
    name: "settings",
    title: "Ajustes",
    icon: "settings",
    outline: "settings-outline",
  },
] as const;

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,

        sceneStyle: {
          backgroundColor: "transparent",
        },

        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,

        tabBarStyle: {
          backgroundColor: "rgba(35, 45, 60, 0.70)",
          borderWidth: 1,
          borderTopWidth: 1,
          borderRadius: 20,
          borderColor: colors.border,
          marginHorizontal: 12,
          marginBottom: Math.max(insets.bottom, 8),
          marginTop: 0,
          height: 66,
          paddingTop: 6,
          paddingBottom: 6,
          elevation: 0,
          shadowOpacity: 0,
        },

        tabBarLabelStyle: {
          fontFamily: fonts.medium,
          fontSize: 10,
        },
      }}
    >
      {screens.map((screen) => (
        <Tabs.Screen
          key={screen.name}
          name={screen.name}
          options={{
            title: screen.title,

            tabBarIcon: ({ focused, size }) => (
              <Ionicons
                name={focused ? screen.icon : screen.outline}
                size={size}
                color={focused ? colors.accent : colors.muted}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
