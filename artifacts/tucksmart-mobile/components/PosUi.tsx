import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { design } from "@/constants/design";
import React, { useState, type PropsWithChildren } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { usePosData } from "@/src/PosDataContext";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { KeyboardStickyView } from "react-native-keyboard-controller";
import type { KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";

export function Screen({
  children,
  scroll = true,
  contentStyle,
  footer,
  scrollRef,
  ...scrollProps
}: PropsWithChildren<
  {
    scroll?: boolean;
    contentStyle?: ViewStyle;
    footer?: React.ReactNode;
    scrollRef?: React.Ref<KeyboardAwareScrollViewRef>;
  } & ScrollViewProps
>) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const webInsets =
    Platform.OS === "web"
    ? { paddingTop: 67, paddingBottom: 92 }
    : { paddingTop: 10, paddingBottom: insets.bottom + 90 };
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      {scroll ? (
        <>
        <KeyboardAwareScrollViewCompat
          ref={scrollRef}
          style={footer ? styles.screenScrollWithFooter : undefined}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          bottomOffset={24}
          showsVerticalScrollIndicator={false}
          {...scrollProps}
          contentContainerStyle={[
            styles.screenContent,
            footer
              ? { paddingTop: Platform.OS === "web" ? 67 : 10, paddingBottom: 14 }
              : webInsets,
            contentStyle,
          ]}
        >
          {children}
        </KeyboardAwareScrollViewCompat>
        {footer ? Platform.OS === "web" ? (
          <View style={[styles.screenFooter, { backgroundColor: colors.background, borderColor: colors.border, paddingBottom: 8 }]}>
            {footer}
          </View>
        ) : (
          <KeyboardStickyView
            style={[styles.screenFooter, { backgroundColor: colors.background, borderColor: colors.border, paddingBottom: Math.max(insets.bottom, 8) }]}
          >
            {footer}
          </KeyboardStickyView>
        ) : null}
        </>
      ) : (
        <View style={[styles.screenContent, webInsets, contentStyle]}>
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

export function ScreenTitle({
  eyebrow,
  title,
  detail,
  trailing,
}: {
  eyebrow?: string;
  title: string;
  detail?: string;
  trailing?: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={styles.titleRow}>
      <View style={styles.titleCopy}>
        {eyebrow ? (
          <Text style={[styles.eyebrow, { color: colors.primary }]}>
            {eyebrow}
          </Text>
        ) : null}
        <Text style={[styles.title, { color: colors.foreground }]}>
          {title}
        </Text>
        {detail ? (
          <Text style={[styles.detail, { color: colors.mutedForeground }]}>
            {detail}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

export function Card({
  children,
  style,
}: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: design.radius.card,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function AppButton({
  label,
  icon,
  onPress,
  secondary = false,
  danger = false,
  disabled = false,
  style,
  testID,
}: {
  label: string;
  icon?: React.ComponentProps<typeof Feather>["name"];
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const colors = useColors();
  const backgroundColor = danger
    ? colors.destructive
    : secondary
      ? colors.secondary
      : colors.primary;
  const color = secondary
    ? colors.secondaryForeground
    : colors.primaryForeground;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor,
          opacity: disabled ? 0.45 : pressed ? 0.92 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
        style,
      ]}
    >
      {icon ? <Feather name={icon} size={17} color={color} /> : null}
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({
  name,
  onPress,
  color,
  accessibilityLabel,
}: {
  name: React.ComponentProps<typeof Feather>["name"];
  onPress: () => void;
  color?: string;
  accessibilityLabel: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        { opacity: pressed ? 0.65 : 1 },
      ]}
    >
      <Feather name={name} size={19} color={color ?? colors.foreground} />
    </Pressable>
  );
}

export function Field({
  label,
  error,
  ...inputProps
}: TextInputProps & { label?: string; error?: string }) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      {label ? (
        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
          {label}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={colors.mutedForeground}
        selectionColor={colors.primary}
        {...inputProps}
        onFocus={(event) => {
          setFocused(true);
          inputProps.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          inputProps.onBlur?.(event);
        }}
        style={[
          styles.input,
          {
            color: colors.foreground,
            backgroundColor: colors.card,
            borderColor: error ? colors.destructive : focused ? colors.primary : colors.border,
            borderWidth: focused ? 1.5 : 1,
            borderRadius: design.radius.control,
          },
          inputProps.style,
        ]}
      />
      {error ? (
        <Text style={[styles.errorText, { color: colors.destructive }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function SectionHeading({
  title,
  trailing,
}: {
  title: string;
  trailing?: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={styles.sectionHeading}>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
        {title}
      </Text>
      {trailing}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  detail,
}: {
  icon: React.ComponentProps<typeof Feather>["name"];
  title: string;
  detail: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.secondary }]}>
        <Feather name={icon} size={23} color={colors.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
        {title}
      </Text>
      <Text style={[styles.emptyDetail, { color: colors.mutedForeground }]}>
        {detail}
      </Text>
    </View>
  );
}

export function SyncBanner() {
  const colors = useColors();
  const { syncStatus, syncError, conflicts, retrySync } = usePosData();
  const content: Record<
    string,
    {
      icon: React.ComponentProps<typeof Feather>["name"];
      text: string;
      tone: string;
    }
  > = {
    loading: {
      icon: "hard-drive",
      text: "Loading shop data",
      tone: colors.mutedForeground,
    },
    saved: {
      icon: "check-circle",
      text: "Saved and synced",
      tone: colors.primary,
    },
    offline: {
      icon: "wifi-off",
      text: "Offline · saved on this phone",
      tone: colors.accentForeground,
    },
    pending: {
      icon: "clock",
      text: "Saved here · waiting to sync",
      tone: colors.accentForeground,
    },
    syncing: {
      icon: "refresh-cw",
      text: "Syncing shop data",
      tone: colors.primary,
    },
    failed: {
      icon: "alert-circle",
      text: "Sync needs attention",
      tone: colors.destructive,
    },
  };
  const item = content[syncStatus];
  return (
    <View style={styles.syncGroup}>
      <View style={[styles.syncBanner, { backgroundColor: colors.secondary }]}>
        <Feather name={item.icon} size={14} color={item.tone} />
        <Text numberOfLines={1} style={[styles.syncText, { color: item.tone }]}>
          {item.text}
        </Text>
        {syncStatus === "syncing" ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : null}
        {syncStatus === "failed" ? (
          <Pressable
            accessibilityRole="button"
            onPress={retrySync}
            testID="retry-sync"
          >
            <Text style={[styles.retryText, { color: colors.primary }]}>
              Retry
            </Text>
          </Pressable>
        ) : null}
      </View>
      {syncError && syncStatus === "failed" ? (
        <Text
          style={[styles.syncError, { color: colors.destructive }]}
          numberOfLines={2}
        >
          {syncError}
        </Text>
      ) : null}
      {conflicts.length > 0 ? (
        <Text style={[styles.conflictText, { color: colors.accentForeground }]}>
          Some edits changed on another device. We kept the newest version;
          sales and payments were kept.
        </Text>
      ) : null}
    </View>
  );
}

export function money(value: number): string {
  return `$${(Number.isFinite(value) ? value : 0).toFixed(2)}`;
}

export function todayKey(value: string | Date): string {
  return new Date(value).toISOString().slice(0, 10);
}

export const uiStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  stack: { gap: 12 },
  muted: { fontSize: 13, lineHeight: 19 },
  bold: { fontFamily: "DMSans_700Bold" },
});

const styles = StyleSheet.create({
  screen: { flex: 1 },
  screenScrollWithFooter: { flex: 1 },
  screenFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    paddingTop: 10,
    shadowColor: "#173b2b",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 8,
  },
  screenContent: { flexGrow: 1, gap: design.spacing.section, paddingHorizontal: design.spacing.screen },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginBottom: 2,
  },
  titleCopy: { flex: 1, gap: 3 },
  eyebrow: {
    fontFamily: "DMSans_700Bold",
    fontSize: 11,
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  title: { fontFamily: "DMSans_700Bold", fontSize: 27, letterSpacing: -0.6 },
  detail: { fontFamily: "DMSans_400Regular", fontSize: 13, lineHeight: 19 },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    padding: design.spacing.card,
    gap: 13,
    shadowColor: design.shadow.color,
    shadowOffset: { width: 0, height: design.shadow.offsetY },
    shadowOpacity: design.shadow.opacity,
    shadowRadius: design.shadow.radius,
    elevation: design.shadow.elevation,
  },
  button: {
    minHeight: 52,
    borderRadius: design.radius.control,
    paddingHorizontal: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  buttonText: { fontFamily: "DMSans_700Bold", fontSize: 15 },
  iconButton: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  field: { gap: 7 },
  fieldLabel: { fontFamily: "DMSans_700Bold", fontSize: 13 },
  input: {
    minHeight: 52,
    borderWidth: 1,
    paddingHorizontal: 13,
    fontFamily: "DMSans_400Regular",
    fontSize: 15,
  },
  errorText: { fontFamily: "DMSans_500Medium", fontSize: 12 },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 3,
  },
  sectionTitle: {
    fontFamily: "DMSans_700Bold",
    fontSize: 17,
    letterSpacing: -0.2,
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 30,
    paddingHorizontal: 18,
    gap: 8,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: "DMSans_700Bold",
    fontSize: 17,
    textAlign: "center",
  },
  emptyDetail: {
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  syncGroup: { gap: 6 },
  syncBanner: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  syncText: { flex: 1, fontFamily: "DMSans_600SemiBold", fontSize: 11 },
  retryText: { fontFamily: "DMSans_700Bold", fontSize: 12, padding: 5 },
  syncError: {
    fontFamily: "DMSans_400Regular",
    fontSize: 11,
    paddingHorizontal: 3,
  },
  conflictText: {
    fontFamily: "DMSans_400Regular",
    fontSize: 11,
    lineHeight: 15,
    paddingHorizontal: 3,
  },
});
