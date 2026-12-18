import * as DocumentPicker from 'expo-document-picker';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { ActionPill, AppButton } from '@/components/ui/button';
import { PageHero } from '@/components/ui/page-hero';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { Palette } from '@/constants/theme';
import { createClient, deleteClient, listClients, uploadCertificate } from '@/lib/nfe-api';
import { Client } from '@/types/nfe';

const emptyAddress = { logradouro: '', numero: '', bairro: '', codigoMunicipio: '', nomeMunicipio: '', uf: 'SP' as const, cep: '', codigoPais: '1058', nomePais: 'Brasil' };

export default function ClientesScreen() {
    const [clients, setClients] = useState<Client[]>([]);
    const [legalName, setLegalName] = useState('');
    const [cnpj, setCnpj] = useState('');
    const [selectedFile, setSelectedFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
    const [certificatePassword, setCertificatePassword] = useState('');
    const [loading, setLoading] = useState(false);

    const loadClients = async () => {
        try {
            setClients((await listClients()).data);
        } catch (error) {
            Alert.alert('Erro', error instanceof Error ? error.message : 'Não foi possível carregar os clientes.');
        }
    };

    useEffect(() => {
        void loadClients();
    }, []);

    const handleCreate = async () => {
        const normalizedCnpj = cnpj.replace(/\D/g, '');
        if (!legalName.trim() || !normalizedCnpj) {
            Alert.alert('Dados obrigatórios', 'Informe a razão social e o CNPJ.');
            return;
        }
        if (normalizedCnpj.length !== 14) {
            Alert.alert('CNPJ inválido', 'O CNPJ deve conter 14 dígitos.');
            return;
        }
        if (!selectedFile || !certificatePassword) {
            Alert.alert('Certificado obrigatório', 'Selecione o arquivo A1 e informe a senha para concluir a configuração.');
            return;
        }
        setLoading(true);
        try {
            const clientResponse = await createClient({
                legalName: legalName.trim(),
                tradeName: null,
                cnpj: normalizedCnpj,
                stateRegistration: null,
                municipalRegistration: null,
                taxRegime: null,
                address: emptyAddress,
            });
            const fileResponse = await fetch(selectedFile.uri);
            if (!fileResponse.ok) {
                throw new Error('Não foi possível ler o arquivo do certificado.');
            }
            await uploadCertificate(
                await fileResponse.blob(),
                selectedFile.name,
                certificatePassword,
                clientResponse.data.id,
            );
            setLegalName('');
            setCnpj('');
            setSelectedFile(null);
            setCertificatePassword('');
            await loadClients();
            Alert.alert('Configuração concluída', 'Cliente e certificado foram cadastrados e vinculados.');
        } catch (error) {
            Alert.alert(
                'Configuração incompleta',
                error instanceof Error
                    ? `${error.message} O cliente pode ter sido cadastrado sem certificado; confira a lista antes de tentar novamente.`
                    : 'Não foi possível concluir o cadastro do cliente e do certificado.',
            );
        } finally {
            setLoading(false);
        }
    };

    const handlePickCertificate = async () => {
        const result = await DocumentPicker.getDocumentAsync({
            type: ['application/x-pkcs12', 'application/octet-stream'],
            copyToCacheDirectory: true,
            multiple: false,
        });
        if (!result.canceled && result.assets[0]) {
            setSelectedFile(result.assets[0]);
            setCertificatePassword('');
        }
    };

    const handleDelete = (client: Client) => {
        Alert.alert('Excluir cliente', `Excluir ${client.legalName}?`, [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Excluir',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await deleteClient(client.id);
                        await loadClients();
                    } catch (error) {
                        Alert.alert('Erro', error instanceof Error ? error.message : 'Não foi possível excluir o cliente.');
                    }
                },
            },
        ]);
    };

    return (
        <Screen>
            <Stack.Screen options={{ title: 'Clientes' }} />

            <PageHero
                eyebrow="Emitentes"
                title="Clientes"
                subtitle="Cadastre o emitente e vincule seu certificado A1 em uma única etapa."
                icon="🏢"
                colors={['#059669', '#10B981', '#0EA5E9']}
            />

            <Card>
                <SectionHeader
                    icon="➕"
                    title="Configurar cliente"
                    subtitle="Preencha os dados da empresa e selecione o certificado digital."
                    color={Palette.emerald}
                    softColor={Palette.emeraldSoft}
                />
                <TextField
                    label="Razão social"
                    required
                    value={legalName}
                    onChangeText={setLegalName}
                    placeholder="Nome empresarial"
                />
                <TextField
                    label="CNPJ"
                    required
                    value={cnpj}
                    onChangeText={setCnpj}
                    placeholder="00.000.000/0000-00"
                    keyboardType="numeric"
                />
                <View style={styles.field}>
                    <Text style={styles.label}>Certificado digital A1</Text>
                    <Pressable
                        onPress={() => void handlePickCertificate()}
                        style={({ pressed }) => [
                            styles.filePicker,
                            !!selectedFile && styles.filePickerSelected,
                            pressed && styles.pressed,
                        ]}>
                        <Text style={styles.filePickerIcon}>📎</Text>
                        <View style={styles.filePickerCopy}>
                            <Text style={styles.filePickerLabel}>
                                {selectedFile ? 'Arquivo selecionado' : 'Selecionar certificado A1'}
                            </Text>
                            <Text style={styles.filePickerValue} numberOfLines={1}>
                                {selectedFile ? selectedFile.name : '.pfx ou .p12'}
                            </Text>
                        </View>
                    </Pressable>
                </View>
                <TextField
                    label="Senha do certificado"
                    required
                    value={certificatePassword}
                    onChangeText={setCertificatePassword}
                    placeholder="Digite a senha do arquivo"
                    secureTextEntry
                />
                <AppButton
                    label={loading ? 'Configurando...' : 'Cadastrar cliente e certificado'}
                    onPress={() => void handleCreate()}
                    loading={loading}
                    icon="🔐"
                    gradient={['#059669', '#10B981', '#0EA5E9']}
                />
            </Card>

            <Card>
                <SectionHeader
                    icon="📋"
                    title="Clientes configurados"
                    subtitle={clients.length ? `${clients.length} ${clients.length === 1 ? 'cliente cadastrado' : 'clientes cadastrados'}` : 'Nenhum cliente cadastrado ainda.'}
                    color={Palette.sky}
                    softColor={Palette.skySoft}
                    action={<Badge label={String(clients.length)} tone="info" />}
                />

                {clients.length > 0 ? (
                    <View style={styles.list}>
                        {clients.map((client) => (
                            <View key={client.id} style={styles.card}>
                                <View style={styles.cardInfo}>
                                    <View style={styles.cardTitleRow}>
                                        <View style={styles.clientIconTile}>
                                            <Text style={styles.clientIcon}>🏢</Text>
                                        </View>
                                        <View style={styles.cardTextWrap}>
                                            <Text style={styles.cardTitle}>{client.legalName}</Text>
                                            <Text style={styles.cardText}>CNPJ: {client.cnpj}</Text>
                                        </View>
                                    </View>
                                    <Badge
                                        label={client.certificateId ? 'Certificado vinculado' : 'Certificado pendente'}
                                        tone={client.certificateId ? 'success' : 'warning'}
                                        icon={client.certificateId ? '✓' : '⏳'}
                                    />
                                </View>
                                <ActionPill
                                    label="Excluir"
                                    icon="🗑️"
                                    color={Palette.danger}
                                    softColor={Palette.roseSoft}
                                    onPress={() => handleDelete(client)}
                                />
                            </View>
                        ))}
                    </View>
                ) : (
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyIcon}>📭</Text>
                        <Text style={styles.emptyTitle}>Sua lista está vazia</Text>
                        <Text style={styles.emptyText}>
                            Cadastre o primeiro cliente acima para começar a emitir notas.
                        </Text>
                    </View>
                )}
            </Card>
        </Screen>
    );
}

const styles = StyleSheet.create({
    pressed: {
        opacity: 0.86,
        transform: [{ scale: 0.99 }],
    },
    field: {
        gap: 6,
    },
    label: {
        color: Palette.ink,
        fontSize: 13,
        fontWeight: '700',
    },
    filePicker: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: Palette.surfaceMuted,
        borderColor: Palette.borderStrong,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    filePickerSelected: {
        backgroundColor: Palette.emeraldSoft,
        borderColor: Palette.emerald,
        borderStyle: 'solid',
    },
    filePickerIcon: {
        fontSize: 20,
    },
    filePickerCopy: {
        flex: 1,
        gap: 2,
    },
    filePickerLabel: {
        color: Palette.ink,
        fontSize: 13,
        fontWeight: '800',
    },
    filePickerValue: {
        color: Palette.inkSoft,
        fontSize: 12,
    },
    list: {
        gap: 12,
    },
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
        backgroundColor: Palette.surfaceMuted,
        borderColor: Palette.border,
        borderWidth: 1,
        borderRadius: 18,
        padding: 14,
    },
    cardInfo: {
        flex: 1,
        minWidth: 190,
        gap: 10,
    },
    cardTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    clientIconTile: {
        width: 40,
        height: 40,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Palette.emeraldSoft,
    },
    clientIcon: {
        fontSize: 19,
        lineHeight: 25,
    },
    cardTextWrap: {
        flex: 1,
        gap: 2,
    },
    cardTitle: {
        color: Palette.ink,
        fontSize: 15,
        fontWeight: '800',
    },
    cardText: {
        color: Palette.inkSoft,
        fontSize: 12,
    },
    emptyState: {
        alignItems: 'center',
        gap: 6,
        backgroundColor: Palette.surfaceMuted,
        borderRadius: 18,
        padding: 24,
    },
    emptyIcon: {
        fontSize: 32,
        lineHeight: 38,
    },
    emptyTitle: {
        color: Palette.ink,
        fontSize: 15,
        fontWeight: '800',
    },
    emptyText: {
        color: Palette.inkSoft,
        fontSize: 13,
        lineHeight: 18,
        textAlign: 'center',
    },
});
