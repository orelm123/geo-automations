import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { Contact, ContactField, ContactsSortOrder, requestPermissionsAsync } from 'expo-contacts';
import { Button, Icon, IconButton, s } from './ui';
import { colors, onColor, radius, type } from '../theme';
import type { Recipient } from '../lib/types';
import { t } from '../i18n';

type Entry = { key: string; name: string; value: string; label: string };

/** Full-screen list of contacts; pick several people at once. */
export function ContactPicker({
  visible,
  mode,
  already,
  onDone,
  onClose,
}: {
  visible: boolean;
  /** "phone" for SMS/WhatsApp, "email" for email. */
  mode: 'phone' | 'email';
  already: Recipient[];
  onDone: (picked: Recipient[]) => void;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<'loading' | 'denied' | 'ready'>('loading');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Record<string, Entry>>({});

  // Start fresh each time the picker opens.
  const [wasVisible, setWasVisible] = useState(visible);
  if (wasVisible !== visible) {
    setWasVisible(visible);
    if (visible) {
      setQuery('');
      setSelected({});
      setStatus('loading');
    }
  }

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    (async () => {
      const perm = await requestPermissionsAsync();
      if (!perm.granted) {
        if (!cancelled) setStatus('denied');
        return;
      }
      const field = mode === 'phone' ? ContactField.PHONES : ContactField.EMAILS;
      const all = await Contact.getAllDetails([ContactField.FULL_NAME, field] as const, { sortOrder: ContactsSortOrder.UserDefault });
      const taken = new Set(already.map((r) => r.value.replace(/[^\d@a-z.]/gi, '').toLowerCase()));
      const list: Entry[] = [];
      for (const c of all) {
        const name = (c.fullName ?? '').trim();
        const items =
          mode === 'phone'
            ? ((c as { phones?: { number?: string; label?: string }[] }).phones ?? []).map((p) => ({ value: p.number ?? '', label: p.label ?? '' }))
            : ((c as { emails?: { address?: string; label?: string }[] }).emails ?? []).map((e) => ({ value: e.address ?? '', label: e.label ?? '' }));
        const seen = new Set<string>();
        for (const it of items) {
          const norm = it.value.replace(/[^\d@a-z.]/gi, '').toLowerCase();
          if (!norm || seen.has(norm) || taken.has(norm)) continue;
          seen.add(norm);
          list.push({ key: `${c.id}:${norm}`, name: name || it.value, value: it.value.trim(), label: it.label.replace(/_\$!<(.*)>!\$_/, '$1') });
        }
      }
      if (!cancelled) {
        setEntries(list);
        setStatus('ready');
      }
    })().catch(() => !cancelled && setStatus('denied'));
    return () => {
      cancelled = true;
    };
  }, [visible, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    const qDigits = q.replace(/[^\d]/g, '');
    return entries.filter((e) => e.name.toLowerCase().includes(q) || (qDigits && e.value.replace(/[^\d]/g, '').includes(qDigits)) || e.value.toLowerCase().includes(q));
  }, [entries, query]);

  const count = Object.keys(selected).length;
  const toggle = (e: Entry) =>
    setSelected((cur) => {
      const next = { ...cur };
      if (next[e.key]) delete next[e.key];
      else next[e.key] = e;
      return next;
    });

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[s.screen, { paddingTop: 18 }]}>
        <View style={[s.row, { paddingHorizontal: 18, marginBottom: 12 }]}>
          <Text style={[type.title, { flex: 1, fontSize: 22 }]} accessibilityRole="header">{t('contactsTitle')}</Text>
          <IconButton icon="close" onPress={onClose} bg={colors.surfaceAlt} label={t('cancel')} />
        </View>

        {status === 'loading' && (
          <View style={{ alignItems: 'center', marginTop: 40 }}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[type.small, { marginTop: 10 }]}>{t('contactsLoading')}</Text>
          </View>
        )}

        {status === 'denied' && (
          <View style={{ padding: 18 }}>
            <Text style={[type.body, { marginBottom: 14 }]}>{t('contactsDenied')}</Text>
            <Button title={t('openSettings')} variant="soft" onPress={() => Linking.openSettings()} />
          </View>
        )}

        {status === 'ready' && (
          <>
            <View style={{ paddingHorizontal: 18 }}>
              <View style={[s.row, { backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.line }]}>
                <Icon name="search" size={18} color={colors.muted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('contactsSearch')}
                  accessibilityLabel={t('contactsSearch')}
                  placeholderTextColor={colors.muted}
                  style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 10, fontSize: 16, color: colors.ink }}
                  autoCorrect={false}
                />
              </View>
            </View>
            <FlatList
              data={filtered}
              keyExtractor={(e) => e.key}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 18, paddingBottom: 120 }}
              ListEmptyComponent={<Text style={[type.small, { textAlign: 'center', marginTop: 30 }]}>{t('contactsNone')}</Text>}
              renderItem={({ item }) => {
                const on = !!selected[item.key];
                return (
                  <Pressable
                    onPress={() => toggle(item)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${item.name}, ${item.value}`}
                    style={[s.row, { paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.line }]}>
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: on ? colors.primary : colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', marginEnd: 12 }}>
                      {on ? <Icon name="checkmark" size={20} color={onColor(colors.primary)} /> : <Text style={{ fontWeight: '700', color: colors.inkSoft }}>{item.name.trim().charAt(0).toUpperCase()}</Text>}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[type.body, { fontWeight: '600' }]} numberOfLines={1}>{item.name}</Text>
                      <Text style={type.small} numberOfLines={1}>{item.value}{item.label ? `  ·  ${item.label}` : ''}</Text>
                    </View>
                  </Pressable>
                );
              }}
            />
            <View style={{ position: 'absolute', left: 18, right: 18, bottom: 30 }}>
              <Button
                title={t('contactsDone', { count })}
                icon="person-add"
                disabled={count === 0}
                onPress={() => onDone(Object.values(selected).map((e) => ({ name: e.name, value: e.value })))}
              />
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}
