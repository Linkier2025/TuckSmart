import { useClerk, useUser } from '@clerk/expo';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { AppButton, Card, Field, Screen, ScreenTitle, SyncBanner } from '@/components/PosUi';
import { usePosData } from '@/src/PosDataContext';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

export default function ProfileScreen() {
  const colors = useColors();
  const { user } = useUser();
  const { signOut } = useClerk();
  const { state, setState, syncStatus } = usePosData();
  const [editing, setEditing] = useState(!state.profile.shopName);
  const [name, setName] = useState(state.profile.fullName || user?.fullName || '');
  const [shop, setShop] = useState(state.profile.shopName);
  const [phone, setPhone] = useState(state.profile.phone);
  const [error, setError] = useState('');
  const email = user?.primaryEmailAddress?.emailAddress ?? '';
  const saved = syncStatus === 'saved';

  const save = () => {
    if (!name.trim()) return setError('Add your name.');
    if (!shop.trim()) return setError('Add your shop name.');
    setState((current) => ({
      ...current,
      profile: {
        fullName: name.trim(),
        shopName: shop.trim(),
        phone: phone.trim(),
        updatedAt: new Date().toISOString(),
      },
    }));
    setError('');
    setEditing(false);
  };

  const confirmSignOut = () => {
    Alert.alert(
      'Sign out?',
      'Your shop data will stay saved on this device. You can sync again after signing back in.',
      [
        { text: 'Stay signed in', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: () => { void signOut(); } },
      ],
    );
  };

  return (
    <Screen>
      <ScreenTitle eyebrow="Your TuckSmart" title="Profile" detail="Shop details and account." />
      <SyncBanner />
      <Card style={styles.accountCard}>
        <View style={[styles.avatar, { backgroundColor: colors.secondary }]}>
          <Text style={[styles.avatarText, { color: colors.primary }]}>
            {(state.profile.fullName || user?.fullName || email || 'T').slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.name, { color: colors.foreground }]}>{state.profile.fullName || user?.fullName || 'Shop owner'}</Text>
          <Text style={[styles.detail, { color: colors.mutedForeground }]}>{email}</Text>
        </View>
        <Feather name="check-circle" size={18} color={colors.primary} />
      </Card>
      <Card style={styles.detailsCard}>
        <View style={styles.shopHeading}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Shop details</Text>
            <Text style={[styles.detail, { color: colors.mutedForeground }]}>Shared with your other signed-in devices.</Text>
          </View>
          {!editing ? (
            <AppButton label="Edit" icon="edit-2" secondary onPress={() => setEditing(true)} style={styles.editButton} />
          ) : null}
        </View>
        {editing ? (
          <View style={styles.form}>
            <Field label="Full name" value={name} onChangeText={(value) => { setName(value); setError(''); }} placeholder="Your name" autoCapitalize="words" testID="profile-name" />
            <Field label="Shop name" value={shop} onChangeText={(value) => { setShop(value); setError(''); }} placeholder="Your shop" autoCapitalize="words" testID="profile-shop" />
            <Field label="Phone (optional)" value={phone} onChangeText={setPhone} placeholder="Phone number" keyboardType="phone-pad" testID="profile-phone" />
            {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
            <AppButton label="Save shop details" icon="check" onPress={save} testID="save-profile" />
          </View>
        ) : (
          <View style={styles.details}>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>Shop name</Text>
              <Text style={[styles.detailValue, { color: colors.foreground }]}>{state.profile.shopName || 'Not set yet'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>Phone</Text>
              <Text style={[styles.detailValue, { color: colors.foreground }]}>{state.profile.phone || 'Not set'}</Text>
            </View>
          </View>
        )}
      </Card>
      <Card style={styles.securityCard}>
        <View style={styles.securityIcon}>
          <Feather name="shield" size={18} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Email account</Text>
          <Text style={[styles.detail, { color: colors.mutedForeground }]}>Password and email verification are managed securely.</Text>
        </View>
      </Card>
      <AppButton label="Sign out" icon="log-out" danger onPress={confirmSignOut} />
      <Text style={[styles.footer, { color: colors.mutedForeground }]}>
        {saved ? 'Your shop is up to date on this device.' : 'Unsynced work is kept on this device until the connection returns.'}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  accountCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  avatar: { width: 48, height: 48, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: 'DMSans_700Bold', fontSize: 19 },
  name: { fontFamily: 'DMSans_700Bold', fontSize: 15 },
  detail: { fontFamily: 'DMSans_400Regular', fontSize: 11, lineHeight: 17, marginTop: 3 },
  detailsCard: { gap: 14 },
  shopHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sectionTitle: { fontFamily: 'DMSans_700Bold', fontSize: 15 },
  editButton: { minHeight: 37, paddingHorizontal: 11 },
  form: { gap: 14 },
  details: { gap: 13, paddingTop: 4 },
  detailRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  detailLabel: { fontFamily: 'DMSans_500Medium', fontSize: 12 },
  detailValue: { fontFamily: 'DMSans_600SemiBold', fontSize: 12, textAlign: 'right', flex: 1 },
  error: { fontFamily: 'DMSans_500Medium', fontSize: 12 },
  securityCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  securityIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  footer: { fontFamily: 'DMSans_400Regular', fontSize: 11, textAlign: 'center', lineHeight: 16 },
});
