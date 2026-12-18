import { Link, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PageHero } from '@/components/ui/page-hero';
import { InlineNotice } from '@/components/ui/inline-notice';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surface';
import { Palette, type GradientColors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { getEmitterCertificate, getMissingFiscalProfileFields } from '@/lib/emitter-readiness';
import { listCertificates, listClients } from '@/lib/nfe-api';
import type { CertificateInfo, Client } from '@/types/nfe';

type QuickAction = {
  label: string;
  description: string;
  href: '/clientes' | '/emitir' | '/presets' | '/consultar' | '/status-nfse' | '/acoes';
  icon: string;
  color: string;
  soft: string;
  group: 'operation' | 'configuration';
};

const quickActions: QuickAction[] = [
  {
    label: 'Emitentes',
    description: 'Cadastre empresas, perfil fiscal e certificado A1.',
    href: '/clientes',
    icon: '🏢',
    color: Palette.emerald,
    soft: Palette.emeraldSoft,
    group: 'configuration',
  },
  {
    label: 'Emitir NFS-e',
    description: 'Preencha e transmita uma nota de serviço.',
    href: '/emitir',
    icon: '🧾',
    color: Palette.indigo,
    soft: Palette.indigoSoft,
    group: 'operation',
  },
  {
    label: 'Presets de emissão',
    description: 'Reutilize dados de serviço (NFS-e) e tomador.',
    href: '/presets',
    icon: '⚡',
    color: Palette.violet,
    soft: Palette.violetSoft,
    group: 'configuration',
  },
  {
    label: 'Consultar NFS-e',
    description: 'Busque uma NFS-e pelo identificador.',
    href: '/consultar',
    icon: '🔍',
    color: Palette.sky,
    soft: Palette.skySoft,
    group: 'operation',
  },
  {
    label: 'Status da NFS-e',
    description: 'Acompanhe o processamento de uma NFS-e.',
    href: '/status-nfse',
    icon: '📡',
    color: Palette.teal,
    soft: Palette.tealSoft,
    group: 'operation',
  },
  {
    label: 'Cancelar NFS-e',
    description: 'Indisponível até implementar o evento oficial assinado.',
    href: '/acoes',
    icon: '🛠️',
    color: Palette.rose,
    soft: Palette.roseSoft,
    group: 'operation',
  },
];

const homeGradient: GradientColors = ['#4F46E5', '#7C3AED', '#EC4899'];

export default function HomeScreen() {
  const { signOut } = useAuth();
  const [certificates, setCertificates] = useState<CertificateInfo[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loadingReadiness, setLoadingReadiness] = useState(true);
  const [readinessError, setReadinessError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoadingReadiness(true);
      setReadinessError(null);
      Promise.all([listClients(), listCertificates()])
        .then(([clientResponse, certificateResponse]) => {
          if (!active) return;
          setClients(clientResponse.data);
          setCertificates(certificateResponse.data);
        })
        .catch((error: unknown) => {
          if (active) {
            setClients([]);
            setCertificates([]);
            setReadinessError(error instanceof Error ? error.message : 'Não foi possível carregar os dados dos emitentes.');
          }
        })
        .finally(() => {
          if (active) setLoadingReadiness(false);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  const activeCertificateCount = clients.filter((client) => {
    const certificate = getEmitterCertificate(client, certificates);
    return certificate?.status === 'active' && new Date(certificate.expiresAt) > new Date();
  }).length;
  const readyEmitterCount = clients.filter((client) => {
    const certificate = getEmitterCertificate(client, certificates);
    return getMissingFiscalProfileFields(client).length === 0
      && certificate?.status === 'active'
      && new Date(certificate.expiresAt) > new Date();
  }).length;
  const renderActions = (group: QuickAction['group']) => (
    <View style={styles.grid}>
      {quickActions.filter((action) => action.group === group).map((action) => (
        <Link key={action.href} href={action.href} asChild>
          <Pressable
            style={({ pressed }) => [
              styles.actionCard,
              { backgroundColor: action.soft, borderColor: `${action.color}26` },
              pressed && styles.pressed,
            ]}>
            <View style={styles.actionIconTile}>
              <Text style={styles.actionIcon}>{action.icon}</Text>
            </View>
            <Text style={styles.actionTitle}>{action.label}</Text>
            <Text style={styles.actionDescription}>{action.description}</Text>
            <Text style={[styles.actionArrow, { color: action.color }]}>Acessar →</Text>
          </Pressable>
        </Link>
      ))}
    </View>
  );

  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false }} />

      <PageHero
        eyebrow="Painel fiscal"
        title="NFS-e Emissor"
        subtitle="Emissão de nota fiscal de serviço com integração ao backend."
        icon="🧾"
        colors={homeGradient}
        right={
          <Pressable
            onPress={signOut}
            accessibilityRole="button"
            style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
            <Text style={styles.logoutText}>Sair</Text>
          </Pressable>
        }>
        <View style={styles.heroStats}>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatLabel}>Emitentes prontos</Text>
            <Text style={styles.heroStatValue}>
              {loadingReadiness ? 'Carregando...' : `${readyEmitterCount} prontos`}
            </Text>
          </View>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatLabel}>Emitentes cadastrados</Text>
            <Text style={styles.heroStatValue}>
              {clients.length} {clients.length === 1 ? 'emitente' : 'emitentes'}
            </Text>
          </View>
        </View>
      </PageHero>

      <Card>
        <SectionHeader
          icon="🧭"
          title="Configuração dos emitentes"
          subtitle={loadingReadiness
            ? 'Carregando dados do servidor...'
            : readinessError ?? `${readyEmitterCount} de ${clients.length} emitentes prontos para emissão; ${activeCertificateCount} certificados ativos.`}
          color={Palette.amber}
          softColor={Palette.amberSoft}
          action={
            <Link href="/clientes" asChild>
              <Pressable style={styles.inlineButton}>
                <Text style={styles.inlineButtonText}>Gerenciar →</Text>
              </Pressable>
            </Link>
          }
        />
        {readinessError ? <InlineNotice message={readinessError} /> : (
          <View style={styles.setupChecklist}>
            <Text style={styles.checklistItem}>{clients.length ? '✓' : '1.'} Cadastrar emitente</Text>
            <Text style={styles.checklistItem}>{clients.some((client) => getMissingFiscalProfileFields(client).length === 0) ? '✓' : '2.'} Completar perfil fiscal</Text>
            <Text style={styles.checklistItem}>{activeCertificateCount ? '✓' : '3.'} Enviar certificado A1</Text>
            <Text style={styles.checklistItem}>{readyEmitterCount ? '✓' : '4.'} Emitir NFS-e</Text>
          </View>
        )}
      </Card>

      <Card>
        <SectionHeader
          icon="🧾"
          title="Operação"
          subtitle="Emitir, consultar e acompanhar notas fiscais."
          color={Palette.violet}
          softColor={Palette.violetSoft}
        />
        {renderActions('operation')}
        {!loadingReadiness && !readinessError && readyEmitterCount === 0 ? (
          <Link href="/clientes" style={styles.readinessLink}>
            Complete o cadastro do emitente antes de emitir →
          </Link>
        ) : null}
      </Card>
      <Card>
        <SectionHeader
          icon="⚙️"
          title="Configuração"
          subtitle="Gerencie emitentes e dados reutilizáveis."
          color={Palette.emerald}
          softColor={Palette.emeraldSoft}
        />
        {renderActions('configuration')}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.99 }],
  },
  logoutButton: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderColor: 'rgba(255,255,255,0.35)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  logoutText: {
    color: Palette.white,
    fontSize: 13,
    fontWeight: '800',
  },
  heroStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  heroStat: {
    flexGrow: 1,
    flexBasis: 130,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderColor: 'rgba(255,255,255,0.24)',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 2,
  },
  heroStatLabel: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  heroStatValue: {
    color: Palette.white,
    fontSize: 14,
    fontWeight: '800',
  },
  inlineButton: {
    backgroundColor: Palette.amberSoft,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  inlineButtonText: {
    color: Palette.warning,
    fontSize: 13,
    fontWeight: '800',
  },
  setupChecklist: {
    gap: 8,
    paddingHorizontal: 4,
  },
  checklistItem: {
    color: Palette.inkSoft,
    fontSize: 13,
    fontWeight: '700',
  },
  readinessLink: {
    color: Palette.indigo,
    fontSize: 13,
    fontWeight: '800',
    marginTop: 12,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.surfaceMuted,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  statusLabel: {
    color: Palette.inkSoft,
    fontSize: 13,
    fontWeight: '700',
  },
  certificateList: {
    gap: 10,
  },
  certificateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    backgroundColor: Palette.surfaceMuted,
    borderRadius: 16,
    padding: 12,
  },
  certificateIconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  certificateIcon: {
    fontSize: 18,
    lineHeight: 24,
  },
  certificateInfo: {
    flex: 1,
    minWidth: 150,
    gap: 2,
  },
  certificateName: {
    color: Palette.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  certificateMeta: {
    color: Palette.inkSoft,
    fontSize: 12,
  },
  emptyText: {
    color: Palette.inkSoft,
    fontSize: 13,
    lineHeight: 19,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCard: {
    flexGrow: 1,
    flexBasis: 210,
    minWidth: 160,
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
    gap: 6,
  },
  actionIconTile: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surface,
    marginBottom: 2,
  },
  actionIcon: {
    fontSize: 20,
    lineHeight: 26,
  },
  actionTitle: {
    color: Palette.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  actionDescription: {
    color: Palette.inkSoft,
    fontSize: 12,
    lineHeight: 17,
    flexGrow: 1,
  },
  actionArrow: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 4,
  },
});
