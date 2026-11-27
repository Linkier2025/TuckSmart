import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import React, { type PropsWithChildren } from 'react';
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
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePosData } from '@/src/PosDataContext';

export function Screen({
  children,
  scroll = true,
  contentStyle,
  ...scrollProps
}: PropsWithChildren<{
  scroll?: boolean;
  contentStyle?: ViewStyle;
} & ScrollViewProps>) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const webInsets = Platform.OS === 'web'
    ? { paddingTop: 67, paddingBottom: 34 }
    : { paddingTop: 10, paddingBottom: insets.bottom + 16 };
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          {...scrollProps}
          contentContainerStyle={[
            styles.screenContent,
            webInsets,
            contentStyle,
          ]}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screenContent, webInsets, contentStyle]}>{children}</View>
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
        {eyebrow ? <Text style={[styles.eyebrow, { color: colors.primary }]}>{eyebrow}</Text> : null}
        <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
        {detail ? <Text style={[styles.detail, { color: colors.mutedForeground }]}>{detail}</Text> : null}
      </View>
      {trailing}
    </View>
  );
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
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
  icon?: React.ComponentProps<typeof Feather>['name'];
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  testID?: string;
}) {
  const colors = useColors();
  const backgroundColor = danger
    ? colors.destructive
    : secondary
      ? colors.secondary
      : colors.primary;
  const color = secondary ? colors.secondaryForeground : colors.primaryForeground;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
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
  name: React.ComponentProps<typeof Feather>['name'];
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
      style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.65 : 1 }]}
    >
      <Feather name={name} size={19} color={color ?? colors.foreground} />
    </Pressable>
  );
}

export function Field({
  label,
  error,
  ...inputProps
}: TextInputProps & { label: string; error?: string }) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.mutedForeground}
        selectionColor={colors.primary}
        {...inputProps}
        style={[
          styles.input,
          {
            color: colors.foreground,
            backgroundColor: colors.card,
            borderColor: error ? colors.destructive : colors.border,
            borderRadius: colors.radius - 4,
          },
          inputProps.style,
        ]}
      />
      {error ? <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text> : null}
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
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{title}</Text>
      {trailing}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  detail,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  title: string;
  detail: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.secondary }]}>
        <Feather name={icon} size={23} color={colors.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.emptyDetail, { color: colors.mutedForeground }]}>{detail}</Text>
    </View>
  );
}

export function SyncBanner() {
  const colors = useColors();
  const { syncStatus, syncError, conflicts, retrySync } = usePosData();
  const content: Record<string, { icon: React.ComponentProps<typeof Feather>['name']; text: string; tone: string }> = {
    loading: { icon: 'hard-drive', text: 'Loading shop data', tone: colors.mutedForeground },
    saved: { icon: 'check-circle', text: 'Saved and synced', tone: colors.primary },
    offline: { icon: 'wifi-off', text: 'Offline · saved on this phone', tone: colors.accentForeground },
    pending: { icon: 'clock', text: 'Saved here · waiting to sync', tone: colors.accentForeground },
    syncing: { icon: 'refresh-cw', text: 'Syncing shop data', tone: colors.primary },
    failed: { icon: 'alert-circle', text: 'Sync needs attention', tone: colors.destructive },
  };
  const item = content[syncStatus];
  return (
    <View style={styles.syncGroup}>
      <View style={[styles.syncBanner, { backgroundColor: colors.secondary }]}>
        <Feather name={item.icon} size={14} color={item.tone} />
        <Text numberOfLines={1} style={[styles.syncText, { color: item.tone }]}>{item.text}</Text>
        {syncStatus === 'syncing' ? <ActivityIndicator size="small" color={colors.primary} /> : null}
        {syncStatus === 'failed' ? (
          <Pressable accessibilityRole="button" onPress={retrySync} testID="retry-sync">
            <Text style={[styles.retryText, { color: colors.primary }]}>Retry</Text>
          </Pressable>
        ) : null}
      </View>
      {syncError && syncStatus === 'failed' ? (
        <Text style={[styles.syncError, { color: colors.destructive }]} numberOfLines={2}>{syncError}</Text>
      ) : null}
      {conflicts.length > 0 ? (
        <Text style={[styles.conflictText, { color: colors.accentForeground }]}>
          Some edits changed on another device. We kept the newest version; sales and payments were kept.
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  stack: { gap: 12 },
  muted: { fontSize: 13, lineHeight: 19 },
  bold: { fontFamily: 'DMSans_700Bold' },
});

const styles = StyleSheet.create({
  screen: { flex: 1 },
  screenContent: { flexGrow: 1, gap: 18, paddingHorizontal: 18 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginBottom: 2 },
  titleCopy: { flex: 1, gap: 3 },
  eyebrow: { fontFamily: 'DMSans_700Bold', fontSize: 11, letterSpacing: 1.1, textTransform: 'uppercase' },
  title: { fontFamily: 'DMSans_700Bold', fontSize: 27, letterSpacing: -0.6 },
  detail: { fontFamily: 'DMSans_400Regular', fontSize: 13, lineHeight: 19 },
  card: { borderWidth: 1, padding: 16, gap: 13 },
  button: { minHeight: 50, borderRadius: 15, paddingHorizontal: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  buttonText: { fontFamily: 'DMSans_700Bold', fontSize: 15 },
  iconButton: { width: 42, height: 42, justifyContent: 'center', alignItems: 'center' },
  field: { gap: 7 },
  fieldLabel: { fontFamily: 'DMSans_700Bold', fontSize: 13 },
  input: { minHeight: 50, borderWidth: 1, paddingHorizontal: 13, fontFamily: 'DMSans_400Regular', fontSize: 15 },
  errorText: { fontFamily: 'DMSans_500Medium', fontSize: 12 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 3 },
  sectionTitle: { fontFamily: 'DMSans_700Bold', fontSize: 17, letterSpacing: -0.2 },
  empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 30, paddingHorizontal: 18, gap: 8 },
  emptyIcon: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontFamily: 'DMSans_700Bold', fontSize: 17, textAlign: 'center' },
  emptyDetail: { fontFamily: 'DMSans_400Regular', fontSize: 13, lineHeight: 19, textAlign: 'center' },
  syncGroup: { gap: 6 },
  syncBanner: { minHeight: 34, paddingHorizontal: 11, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 7 },
  syncText: { flex: 1, fontFamily: 'DMSans_600SemiBold', fontSize: 11 },
  retryText: { fontFamily: 'DMSans_700Bold', fontSize: 12, padding: 5 },
  syncError: { fontFamily: 'DMSans_400Regular', fontSize: 11, paddingHorizontal: 3 },
  conflictText: { fontFamily: 'DMSans_400Regular', fontSize: 11, lineHeight: 15, paddingHorizontal: 3 },
});
