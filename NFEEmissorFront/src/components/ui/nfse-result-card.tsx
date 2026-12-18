import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Palette } from '@/constants/theme';

type NfseResultCardProps = {
  data: unknown;
  title: string;
  icon: string;
};

function statusTone(status: string): BadgeTone {
  const normalized = status.toLowerCase();
  if (/autoriz|conclu|aprov|emitid|processad/.test(normalized)) return 'success';
  if (/cancel|rejeit|erro|negad|falh/.test(normalized)) return 'danger';
  return 'info';
}

export function NfseResultCard({ data, title, icon }: NfseResultCardProps) {
  const [showDetails, setShowDetails] = useState(false);
  const record = typeof data === 'object' && data !== null && !Array.isArray(data)
    ? data as Record<string, unknown>
    : {};
  const id = typeof record.id === 'string' ? record.id : 'Não informado';
  const status = typeof record.status === 'string' ? record.status : 'Recebido';
  const technicalDetails = JSON.stringify(data, null, 2) ?? String(data);

  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Text style={styles.icon}>{icon}</Text>
        <Text style={styles.title}>{title}</Text>
        <Badge label={status} tone={statusTone(status)} />
      </View>
      <Text style={styles.label}>Identificador</Text>
      <Text selectable style={styles.identifier}>{id}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showDetails }}
        onPress={() => setShowDetails((visible) => !visible)}
        style={styles.detailsButton}>
        <Text style={styles.detailsLabel}>{showDetails ? 'Ocultar detalhes técnicos' : 'Detalhes técnicos'}</Text>
        <Text style={styles.detailsArrow}>{showDetails ? '−' : '+'}</Text>
      </Pressable>
      {showDetails ? (
        <View style={styles.details}>
          <Text selectable style={styles.detailsText}>{technicalDetails}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.surface,
    borderColor: Palette.border,
    borderRadius: 18,
    borderWidth: 1,
    gap: 10,
    padding: 16,
  },
  heading: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  icon: {
    fontSize: 18,
  },
  title: {
    color: Palette.ink,
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
  },
  label: {
    color: Palette.inkSoft,
    fontSize: 12,
    fontWeight: '700',
  },
  identifier: {
    color: Palette.indigo,
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 20,
  },
  detailsButton: {
    alignItems: 'center',
    borderTopColor: Palette.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 10,
  },
  detailsLabel: {
    color: Palette.indigo,
    fontSize: 13,
    fontWeight: '700',
  },
  detailsArrow: {
    color: Palette.indigo,
    fontSize: 18,
    fontWeight: '800',
  },
  details: {
    backgroundColor: Palette.surfaceMuted,
    borderRadius: 12,
    padding: 12,
  },
  detailsText: {
    color: Palette.inkSoft,
    fontFamily: 'monospace',
    fontSize: 11,
    lineHeight: 16,
  },
});
